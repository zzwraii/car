/**
 * СЛОЙ ПРЕДСТАВЛЕНИЯ (UI): карта Leaflet и маркеры машин.
 * PRESENTATION LAYER (UI): Leaflet map and car markers.
 *
 * Экспортируемые map и carMarkers читает также zones-ui.js.
 * The exported map and carMarkers are also read by zones-ui.js.
 */
import { CarService } from '../services/car-service.js';
import { escapeHtml } from './ui-helpers.js';
import { applyZoneFilter, inspectZonePoint, loadMapZones } from './zones-ui.js';


/** Экземпляр карты Leaflet (создаётся лениво). / Leaflet map instance (created lazily). */
export let map;

/** Маркеры машин: {marker, class, name}. / Car markers: {marker, class, name}. */
export let carMarkers = [];

/** Центр карты по умолчанию (центр Красноярска). / Default map centre (Krasnoyarsk centre). */
const MAP_CENTER = [56.0184, 92.8672];

/** Начальный масштаб карты. / Initial map zoom. */
const MAP_ZOOM = 13;

/**
 * Иконка маркера машины для класса (буква из CarService.CLASS_META).
 * Car marker icon for a class (letter from CarService.CLASS_META).
 * @param {string} classKey
 * @returns {L.DivIcon}
 */
function createCarIcon(classKey) {
    const letter = (CarService.CLASS_META[classKey] || {}).letter || '?';
    return L.divIcon({
        className: 'custom-marker',
        html: `<div class="legend-marker ${escapeHtml(classKey)}" style="width:32px;height:32px;font-size:0.9rem">${letter}</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -32],
    });
}

/**
 * HTML попапа машины на карте.
 * HTML of the car popup on the map.
 * @param {object} car
 * @returns {string}
 */
function renderCarPopup(car) {
    return `<div class="map-popup">
        <div class="map-popup-header">
            <div class="map-popup-car">${escapeHtml(car.emoji || '🚗')}</div>
            <div><div class="map-popup-title">${escapeHtml(car.name)}</div><span class="map-popup-class ${escapeHtml(car.classKey)}">${escapeHtml(car.class || 'Автомобиль')}</span></div>
        </div>
        <div class="map-popup-price">${car.pricePerMin} ₽ <small>/ мин</small></div>
        <div class="map-popup-specs">
            <span class="map-popup-spec">⚙️ ${escapeHtml(car.transmission || 'АКПП')}</span>
            <span class="map-popup-spec">⛽ ${escapeHtml(car.fuel || 'Бензин')}</span>
            <span class="map-popup-spec">👥 ${escapeHtml(car.seats || 5)} мест</span>
        </div>
        <button class="btn btn-primary btn-sm map-popup-btn" data-car-action="book" data-car-id="${car.id}">Забронировать</button>
        <button class="btn btn-info btn-sm map-popup-btn" style="margin-top:6px" data-car-action="info" data-car-id="${car.id}">ℹ️ Подробнее</button>
    </div>`;
}

/**
 * Добавить на карту маркеры всех машин из CarService.
 * Add markers for all cars from CarService to the map.
 */
function addCarMarkers() {
    carMarkers.forEach(({ marker }) => map.removeLayer(marker));
    carMarkers = CarService.mapPoints().map(({ car, lat, lng }) => {
        const marker = L.marker([lat, lng], { icon: createCarIcon(car.classKey) }).addTo(map);
        marker.bindPopup(renderCarPopup(car), { maxWidth: 300, minWidth: 250, closeButton: true, autoClose: true });
        return { marker, class: car.classKey, name: car.name };
    });
    // Учесть текущие фильтры слоёв (функция из zones-ui.js). / Respect current layer filters (function from zones-ui.js).
    applyZoneFilter();
    setTimeout(() => {
        document.querySelectorAll('.custom-marker').forEach(marker => { marker.style.animation = 'pulse 2s infinite'; });
    }, 500);
}

/**
 * Создать карту (один раз). Маркеры добавляются, когда загружен автопарк.
 * Create the map (once). Markers are added when the fleet is loaded.
 */
export function initMap() {
    if (map || typeof L === 'undefined') return;
    map = L.map('carMap', { zoomControl: true, attributionControl: true }).setView(MAP_CENTER, MAP_ZOOM);
    map.attributionControl.setPrefix('<span role="img" aria-label="Флаг России" style="display:inline-block;width:18px;height:12px;vertical-align:middle;background:linear-gradient(to bottom,#fff 0%,#fff 33.333%,#0039a6 33.333%,#0039a6 66.667%,#d52b1e 66.667%,#d52b1e 100%);box-shadow:0 0 1px #777"></span> <a href="https://leafletjs.com" title="Интерактивная карта">Leaflet</a>');
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
    }).addTo(map);
    map.on('click', event => inspectZonePoint(event.latlng.lat, event.latlng.lng));
    CarService.load().then(addCarMarkers).catch(error => console.error(error));
    loadMapZones();
}

/** Закрыть открытый попап карты. / Close the open map popup. */
export function closeMapPopup() { if (map) map.closePopup(); }

/**
 * Создать карту, когда блок «Зоны» появится на экране (ленивая загрузка).
 * Create the map when the "Zones" block scrolls into view (lazy loading).
 */
export function initLazyMap() {
    const zonesSection = document.getElementById('zones');
    if (!zonesSection) {
        window.addEventListener('load', () => { if (document.getElementById('carMap') && !map) initMap(); });
        return;
    }
    const mapObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => { if (entry.isIntersecting && !map) initMap(); });
    }, { threshold: 0.1 });
    mapObserver.observe(zonesSection);
}
