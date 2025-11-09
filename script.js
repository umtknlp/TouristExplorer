const map = L.map('map').setView([20, 0], 2);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: ''
}).addTo(map);

const cities = [
  { name: "Rome", lat: 41.9028, lon: 12.4964, qid: "Q220", emoji: "🏛️" },
  { name: "Istanbul", lat: 41.0082, lon: 28.9784, qid: "Q406", emoji: "🕌" },
  { name: "Paris", lat: 48.8566, lon: 2.3522, qid: "Q90", emoji: "🗼" },
  { name: "London", lat: 51.5074, lon: -0.1278, qid: "Q84", emoji: "🎡" },
  { name: "Berlin", lat: 52.52, lon: 13.4050, qid: "Q64", emoji: "🏰" },
  { name: "New York", lat: 40.7128, lon: -74.0060, qid: "Q60", emoji: "🗽" },
  { name: "Tokyo", lat: 35.6895, lon: 139.6917, qid: "Q1490", emoji: "🏯" },
  { name: "Moscow", lat: 55.7558, lon: 37.6173, qid: "Q649", emoji: "🏛️" },
  { name: "Sydney", lat: -33.8688, lon: 151.2093, qid: "Q3130", emoji: "🌉" },
  { name: "Cairo", lat: 30.0444, lon: 31.2357, qid: "Q85", emoji: "🏜️" },
  { name: "Rio de Janeiro", lat: -22.9068, lon: -43.1729, qid: "Q8672", emoji: "🏖️" },
  { name: "Barcelona", lat: 41.3851, lon: 2.1734, qid: "Q1492", emoji: "🏛️" },
  { name: "Amsterdam", lat: 52.3676, lon: 4.9041, qid: "Q727", emoji: "🌷" },
];

const typeQIDs = {
  all: ["wd:Q4989906", "wd:Q41176", "wd:Q42576", "wd:Q23413"], // monument, church, mosque, museum
  monument: ["wd:Q4989906"],
  church: ["wd:Q41176"],
  mosque: ["wd:Q42576"],
  museum: ["wd:Q23413"],
};

const cardList = document.getElementById('card-list');
let cityMarkers = [];
let placeMarkers = [];
let currentPlaces = [];
let favorites = JSON.parse(localStorage.getItem('favorites') || '[]');
let plan = JSON.parse(localStorage.getItem('visitPlan') || '[]');
let currentFilter = 'all';

function toggleTheme() {
  const body = document.body;
  const themeBtn = document.querySelector('.theme-toggle');

  if (body.getAttribute('data-theme') === 'dark') {
    body.setAttribute('data-theme', 'light');
    themeBtn.textContent = '☀️';
  } else {
    body.setAttribute('data-theme', 'dark');
    themeBtn.textContent = '🌙';
  }
}

function showLoadingSkeleton() {
  cardList.innerHTML = `
    <div class="card-list-content">
      ${Array(6).fill(0).map(() => `
        <div class="skeleton-card">
          <div class="skeleton skeleton-title"></div>
          <div class="skeleton skeleton-image"></div>
          <div class="skeleton skeleton-text"></div>
          <div class="skeleton skeleton-text"></div>
          <div class="skeleton skeleton-text"></div>
        </div>
      `).join('')}
    </div>
  `;
}

function addCityMarkers() {
  cityMarkers.forEach(m => map.removeLayer(m));
  cityMarkers = [];

  cities.forEach(city => {
    const marker = L.marker([city.lat, city.lon]).addTo(map)
      .bindPopup(`${city.emoji} ${city.name}`);

    marker.on('click', () => {
      map.setView([city.lat, city.lon], 12);
      fetchTouristPlaces(city);
    });

    cityMarkers.push(marker);
  });
}

function resetCardList() {
  cardList.innerHTML = `
    <div class="welcome-message">
      <div class="welcome-icon">🗺️</div>
      <h2 class="welcome-title">Discover Amazing Places</h2>
      <p class="welcome-subtitle">Explore historical sites, museums, and landmarks around the world</p>
      <div class="city-buttons">
        ${cities.slice(0, 6).map(city => `
          <button class="city-btn" onclick="fetchTouristPlaces(cities[${cities.indexOf(city)}])">
            ${city.emoji} ${city.name}
          </button>
        `).join('')}
      </div>
    </div>
  `;

  placeMarkers.forEach(m => map.removeLayer(m));
  placeMarkers = [];
  currentPlaces = [];
  addCityMarkers();
}

function fetchTouristPlaces(city) {
  showLoadingSkeleton();

  placeMarkers.forEach(m => map.removeLayer(m));
  cityMarkers.forEach(m => map.removeLayer(m));
  placeMarkers = [];

  const filterQIDs = typeQIDs[currentFilter] || typeQIDs.all;
  const qidValues = filterQIDs.join(' ');

  const sparqlQuery = `
    SELECT DISTINCT ?place ?placeLabel ?placeDescription ?coord ?image ?address ?website ?phone ?openingHours ?entryFee WHERE {
      ?place wdt:P31/wdt:P279* ?type .
      VALUES ?type { ${qidValues} }
      ?place wdt:P131 wd:${city.qid} .
      OPTIONAL { ?place schema:description ?placeDescription FILTER (LANG(?placeDescription) = "en") }
      OPTIONAL { ?place wdt:P625 ?coord. }
      OPTIONAL { ?place wdt:P18 ?image. }
      OPTIONAL { ?place wdt:P969 ?address. }
      OPTIONAL { ?place wdt:P856 ?website. }
      OPTIONAL { ?place wdt:P1329 ?phone. }
      OPTIONAL { ?place wdt:P6375 ?openingHours. }
      OPTIONAL { ?place wdt:P2196 ?entryFee. }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    }
    LIMIT 30
  `;

  const url = 'https://query.wikidata.org/sparql?query=' + encodeURIComponent(sparqlQuery);

  fetch(url, { headers: { 'Accept': 'application/sparql-results+json' } })
    .then(res => res.json())
    .then(data => {
      const uniquePlacesMap = new Map();
      data.results.bindings.forEach(p => {
        if (!uniquePlacesMap.has(p.place.value)) {
          uniquePlacesMap.set(p.place.value, p);
        }
      });

      const places = Array.from(uniquePlacesMap.values()).filter(p => p.image && p.image.value);
      currentPlaces = places;

      if (places.length === 0) {
        cardList.innerHTML = `
          <div class="error-message">
            <h3>No places found</h3>
            <p>No tourist places with images found for this city in the selected category.</p>
            <button class="back-btn" onclick="resetCardList()">← Back to Cities</button>
          </div>
        `;
        return;
      }

      renderPlaces(places);
    })
    .catch(err => {
      cardList.innerHTML = `
        <div class="error-message">
          <h3>Connection Error</h3>
          <p>Unable to fetch places. Please check your internet connection.</p>
          <button class="back-btn" onclick="resetCardList()">← Back to Cities</button>
        </div>
      `;
    });
}

function renderPlaces(places) {
  let html = `<button class="back-btn" onclick="resetCardList()">← Back to Cities</button>`;
  html += '<div class="card-list-content">';

  places.forEach((p, index) => {
    const label = p.placeLabel?.value || "No name";
    const desc = p.placeDescription?.value || 'No description available.';
    const image = p.image.value;
    const coord = p.coord?.value || null;
    const address = p.address?.value || null;
    const website = p.website?.value || null;
    const phone = p.phone?.value || null;
    const openingHours = p.openingHours?.value || null;
    const entryFee = p.entryFee?.value || null;
    const placeId = p.place.value;
    const isFavorite = favorites.includes(placeId);
    const isPlanned = plan.includes(placeId);

    if (coord) {
      const match = coord.match(/Point\(([-\d\.]+) ([-\d\.]+)\)/);
      if (match) {
        const lon = parseFloat(match[1]);
        const lat = parseFloat(match[2]);
        const marker = L.circleMarker([lat, lon], {
          radius: 8,
          color: '#6366f1',
          fillColor: '#8b5cf6',
          fillOpacity: 0.8,
          weight: 2
        }).addTo(map);
        marker.bindPopup(`<b>${label}</b>`);
        placeMarkers.push(marker);
      }
    }

    const galleryId = `gallery-${index}`;
    const galleryButtonId = `gallery-btn-${index}`;

    html += `
      <div class="card" data-place-id="${placeId}">
        <button class="favorite-btn ${isFavorite ? 'active' : ''}" onclick="toggleFavorite('${placeId}', this)" title="${isFavorite ? 'Remove from favorites' : 'Add to favorites'}">
          ${isFavorite ? '❤️' : '🤍'}
        </button>
        <img src="${image}" alt="${label}" class="card-image" />
        <div class="card-content">
          <h3 class="card-title">${label}</h3>
          <p class="card-description">${desc}</p>
          <div class="card-info">
            ${address ? `<div class="info-item"><span class="info-icon">📍</span> ${address}</div>` : ''}
            ${phone ? `<div class="info-item"><span class="info-icon">📞</span> ${phone}</div>` : ''}
            ${website ? `<div class="info-item"><span class="info-icon">🌐</span> <a href="${website}" target="_blank" style="color: var(--primary-color);">Website</a></div>` : ''}
            ${openingHours ? `<div class="info-item"><span class="info-icon">🕒</span> ${openingHours}</div>` : ''}
            ${entryFee ? `<div class="info-item"><span class="info-icon">💰</span> ${entryFee}</div>` : ''}
          </div>
          <button id="${galleryButtonId}" class="gallery-btn" onclick="loadGallery('${label}', '${galleryId}')">🖼️ More Images</button>
          <div id="${galleryId}" class="image-gallery"></div>
          <button class="plan-btn ${isPlanned ? 'planned' : ''}" onclick="addToPlan('${placeId}', this)">${isPlanned ? '📌 Planned' : '📍 Add to Plan'}</button>
        </div>
      </div>
    `;
  });

  html += '</div>';
  cardList.innerHTML = html;
}

function toggleFavorite(placeId, button) {
  const index = favorites.indexOf(placeId);
  if (index > -1) {
    favorites.splice(index, 1);
    button.textContent = '🤍';
    button.classList.remove('active');
    button.title = 'Add to favorites';
  } else {
    favorites.push(placeId);
    button.textContent = '❤️';
    button.classList.add('active');
    button.title = 'Remove from favorites';
  }
  localStorage.setItem('favorites', JSON.stringify(favorites));
}



function addToPlan(placeId, button) {
  if (!plan.includes(placeId)) {
    plan.push(placeId);
    button.textContent = '📌 Planned';
    button.classList.add('planned');
    localStorage.setItem('visitPlan', JSON.stringify(plan));
  }
}

function showPlan() {
  const plannedPlaces = currentPlaces.filter(p => plan.includes(p.place.value));
  if (plannedPlaces.length === 0) {
    cardList.innerHTML = `
      <div class="error-message">
        <h3>No planned places</h3>
        <p>You haven't added any places to your visit plan.</p>
        <button class="back-btn" onclick="resetCardList()">← Back to Cities</button>
      </div>
    `;
    return;
  }
  renderPlaces(plannedPlaces);
}

function injectPlanButton() {
  const btnContainer = document.querySelector('.city-buttons');
  if (!btnContainer) return;

  const planBtn = document.createElement('button');
  planBtn.textContent = '🧭 My Plan';
  planBtn.className = 'city-btn';
  planBtn.onclick = showPlan;

  btnContainer.appendChild(planBtn);
}

// Wikimedia Commons'tan kategoriye göre resim çekme
function fetchCommonsImages(categoryName) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=categorymembers&gcmtitle=Category:${encodeURIComponent(categoryName)}&gcmtype=file&gcmlimit=10&prop=imageinfo&iiprop=url`;

  return fetch(url)
    .then(res => res.json())
    .then(data => {
      const pages = data.query?.pages || {};
      const images = Object.values(pages)
        .map(p => p.imageinfo?.[0]?.url)
        .filter(Boolean);
      return images;
    })
    .catch(err => {
      console.error("Commons image fetch error:", err);
      return [];
    });
}

let plan = JSON.parse(localStorage.getItem('visitPlan') || '[]');
let favorites = JSON.parse(localStorage.getItem('favorites') || '[]');

function addToPlan(placeId, button) {
  if (!plan.includes(placeId)) {
    plan.push(placeId);
    button.textContent = '📌 Planned';
    button.classList.add('planned');
    localStorage.setItem('visitPlan', JSON.stringify(plan));
  }
}

function toggleFavorite(placeId, button) {
  const index = favorites.indexOf(placeId);
  if (index === -1) {
    favorites.push(placeId);
    button.textContent = '❤️';
    button.classList.add('active');
    button.title = 'Remove from favorites';
  } else {
    favorites.splice(index, 1);
    button.textContent = '🤍';
    button.classList.remove('active');
    button.title = 'Add to favorites';
  }
  localStorage.setItem('favorites', JSON.stringify(favorites));
}

function showPlan() {
  const plannedPlaces = currentPlaces.filter(p => plan.includes(p.place.value));
  if (plannedPlaces.length === 0) {
    cardList.innerHTML = `
      <div class="error-message">
        <h3>No planned places</h3>
        <p>You haven't added any places to your visit plan.</p>
        <button class="back-btn" onclick="resetCardList()">← Back to Cities</button>
      </div>
    `;
    return;
  }
  renderPlaces(plannedPlaces);
}

function injectPlanButton() {
  const btnContainer = document.querySelector('.city-buttons');
  if (!btnContainer) return;

  const planBtn = document.createElement('button');
  planBtn.textContent = '🧭 My Plan';
  planBtn.className = 'city-btn';
  planBtn.onclick = showPlan;

  btnContainer.appendChild(planBtn);
}

function renderPlaces(places) {
  let html = `<button class="back-btn" onclick="resetCardList()">← Back to Cities</button>`;
  html += '<div class="card-list-content">';

  places.forEach((p, index) => {
    const label = p.placeLabel?.value || "No name";
    if (label.length <= 1 || /subway|metro|underground|bridge|avenue/i.test(label)) return;

    const desc = p.placeDescription?.value || 'No description available.';
    const image = p.image.value;
    const coord = p.coord?.value || null;
    const address = p.address?.value || null;
    const website = p.website?.value || null;
    const phone = p.phone?.value || null;
    const openingHours = p.openingHours?.value || null;
    const entryFee = p.entryFee?.value || null;
    const placeId = p.place.value;
    const isFavorite = favorites.includes(placeId);
    const isPlanned = plan.includes(placeId);

    if (coord) {
      const match = coord.match(/Point\(([-\d\.]+) ([-\d\.]+)\)/);
      if (match) {
        const lon = parseFloat(match[1]);
        const lat = parseFloat(match[2]);
        const marker = L.circleMarker([lat, lon], {
          radius: 8,
          color: '#6366f1',
          fillColor: '#8b5cf6',
          fillOpacity: 0.8,
          weight: 2
        }).addTo(map);
        marker.bindPopup(`<b>${label}</b>`);
        placeMarkers.push(marker);
      }
    }

    const galleryId = `gallery-${index}`;
    const galleryButtonId = `gallery-btn-${index}`;

    html += `
      <div class="card" data-place-id="${placeId}">
        <img src="${image}" alt="${label}" class="card-image" />
        <div class="card-content">
          <h3 class="card-title">${label}</h3>
          <p class="card-description">${desc}</p>
          <div class="card-info">
            ${address ? `<div class="info-item"><span class="info-icon">📍</span> ${address}</div>` : ''}
            ${phone ? `<div class="info-item"><span class="info-icon">📞</span> ${phone}</div>` : ''}
            ${openingHours ? `<div class="info-item"><span class="info-icon">🕒</span> ${openingHours}</div>` : ''}
            ${entryFee ? `<div class="info-item"><span class="info-icon">💰</span> ${entryFee}</div>` : ''}
          </div>
          <button id="${galleryButtonId}" class="gallery-btn" onclick="loadGallery('${label}', '${galleryId}')">🖼️ More Images</button>
          <div id="gallery-${index}" class="image-gallery"></div>
          <div class="card-actions">
            ${website ? `<div class="info-item"><span class="info-icon">🌐</span> <a href="${website}" target="_blank" style="color: var(--primary-color);">Website</a></div>` : ''}
            <button class="plan-btn ${isPlanned ? 'planned' : ''}" onclick="addToPlan('${placeId}', this)">${isPlanned ? '📌 Planned' : '📍 Add to Plan'}</button>
            <button class="favorite-btn-red ${isFavorite ? 'active' : ''}" onclick="toggleFavorite('${placeId}', this)">${isFavorite ? '❤️ Favorite' : '🤍 Add to Favorites'}</button>
          </div>
        </div>
      </div>
    `;
  });

  html += '</div>';
  cardList.innerHTML = html;
}

function loadGallery(categoryName, galleryId) {
  const btn = document.getElementById(galleryId.replace('gallery', 'gallery-btn'));
  btn.disabled = true;
  btn.textContent = '🔄 Loading...';

  fetchCommonsImages(categoryName).then(images => {
    const gallery = document.getElementById(galleryId);
    if (images.length === 0) {
      gallery.innerHTML = '<p style="margin-top: 5px;">No additional images found.</p>';
    } else {
      gallery.innerHTML = images.map(url => `
        <img src="${url}" style="width: 80px; height: auto; margin: 4px; border-radius: 6px;" />
      `).join('');
    }
    btn.textContent = '🖼️ More Images';
    btn.disabled = false;
  });
}

window.addEventListener('DOMContentLoaded', injectPlanButton);

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    if (currentPlaces.length > 0) {
      // Yeniden filtre uygula
      fetchTouristPlaces(cities.find(c => c.lat === map.getCenter().lat && c.lon === map.getCenter().lng) || cities[0]);
    }
  });
});

document.getElementById('searchInput').addEventListener('input', (e) => {
  const searchTerm = e.target.value.toLowerCase();
  if (currentPlaces.length === 0) return;

  const filteredPlaces = currentPlaces.filter(place => {
    const label = place.placeLabel?.value || '';
    const desc = place.placeDescription?.value || '';
    return label.toLowerCase().includes(searchTerm) || desc.toLowerCase().includes(searchTerm);
  });

  renderPlaces(filteredPlaces);
});

// Başlangıçta
resetCardList();
window.addEventListener('DOMContentLoaded', injectPlanButton);
