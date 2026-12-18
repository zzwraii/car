/**
 * СЛОЙ ПРЕДСТАВЛЕНИЯ (UI): слои зон на карте, фильтры, проверка точки, пункты возврата.
 * PRESENTATION LAYER (UI): map zone layers, filters, point check, collection points.
 *
 * Перенесено из static/js/zones.js; геометрия и правила — в services/zone-service.js.
 * Moved from static/js/zones.js; geometry and rules live in services/zone-service.js.
 * Использует тот же экземпляр Leaflet (map), что и маркеры машин.
 * Uses the same Leaflet instance (map) as the car markers.
 */
import { ZoneService } from '../services/zone-service.js';
import { carMarkers, initMap, map } from './map-ui.js';
import { escapeHtml, showToast } from './ui-helpers.js';


/** Промис загрузки зон (общий для всех вызовов). / Zone loading promise (shared by all callers). */
let zoneLoadPromise;

/** Текущий фильтр слоёв: all | cars | travel | prohibited | parking | collection. / Current layer filter. */
let selectedZoneFilter = 'all';

/** Текущий фильтр класса машин на карте. / Current car class filter on the map. */
let activeFilter = 'all';

/** Маркер выбранной для проверки точки. / Marker of the point picked for checking. */
let pointMarker;

/** Группы слоёв Leaflet по типу. / Leaflet layer groups by type. */
const zoneLayers = {};

/** Полигоны зон по id: {layer, type}. / Zone polygons by id: {layer, type}. */
const zoneFeatures = {};

/** Маркеры бесплатных парковок по id. / Free parking markers by id. */
const parkingFeatures = {};

/** Маркеры пунктов возврата по id. / Collection point markers by id. */
const collectionFeatures = {};

/**
 * Добавить полигон зоны в слой с попапом и проверкой точки по клику.
 * Add a zone polygon to its layer with a popup and point check on click.
 * @param {object} zone
 * @param {string} type - travel | prohibited
 * @param {object} style - стиль Leaflet / Leaflet style
 */
function addZonePolygon(zone, type, style) {
    const layer = L.polygon(zone.coordinates, { ...style, bubblingMouseEvents: false });
    layer.bindPopup(`<div class="${type === 'prohibited' ? 'prohibited' : 'dropoff'}-popup"><h4>${escapeHtml(zone.name)}</h4><p>${escapeHtml(zone.description || zone.warning)}</p><small>Демонстрационная граница</small></div>`);
    layer.on('click', e => inspectZonePoint(e.latlng.lat, e.latlng.lng));
    layer.addTo(zoneLayers[type]);
    zoneFeatures[zone.id || 'travel'] = { layer, type };
}

/**
 * Добавить маркер бесплатной парковки.
 * Add a free parking marker.
 * @param {object} parking
 */
function addParkingMarker(parking) {
    const marker = L.marker([parking.lat, parking.lng], { icon: L.divIcon({ className: 'parking-map-icon', html: '<div class="custom-parking-marker">P</div>', iconSize: [32, 32], iconAnchor: [16, 16] }) });
    marker.bindPopup(`<div class="parking-popup"><h4>🅿 ${escapeHtml(parking.name)}</h4><p>${escapeHtml(parking.address)}</p><p>${escapeHtml(parking.rule)}</p><small>Учебный пример бесплатной парковки. Наличие мест не отслеживается.</small></div>`);
    marker.addTo(zoneLayers.parking);
    parkingFeatures[parking.id] = marker;
}

/**
 * Добавить пункт возврата: сектор, маркер и карточку в список.
 * Add a collection point: sector, marker and a card in the list.
 * @param {object} point
 * @param {HTMLElement} collectionList - контейнер карточек / cards container
 */
function addCollectionPoint(point, collectionList) {
    const sector = L.polygon(point.coordinates, { color: '#9333ea', fillOpacity: 0.3, weight: 2, bubblingMouseEvents: false }).addTo(zoneLayers.collection);
    const marker = L.marker([point.lat, point.lng], { icon: L.divIcon({ className: 'parking-map-icon', html: '<div class="collection-marker">С</div>', iconSize: [36, 36], iconAnchor: [18, 18] }) }).addTo(zoneLayers.collection);
    marker.bindPopup(`<div class="parking-popup"><h4>📍 ${escapeHtml(point.name)}</h4><p>${escapeHtml(point.district)} район · ${escapeHtml(point.address)}</p><p>${escapeHtml(point.rule)}</p><strong>Возврат после завершения аренды · забор сотрудником</strong><p><small>Демонстрационный пункт. Заявка автоматически не отправляется.</small></p></div>`);
    sector.on('click', e => inspectZonePoint(e.latlng.lat, e.latlng.lng));
    collectionFeatures[point.id] = marker;

    // Карточка пункта в списке под картой. / Point card in the list below the map.
    const card = document.createElement('div');
    card.className = 'collection-card';
    const title = document.createElement('h4'); title.textContent = point.district + ' район · ' + point.name;
    const address = document.createElement('p'); address.textContent = point.address;
    const rule = document.createElement('p'); rule.textContent = point.rule;
    const button = document.createElement('button'); button.className = 'zone-locate-btn'; button.textContent = 'Показать пункт возврата'; button.onclick = () => focusCollection(point.id);
    card.append(title, address, rule, button);
    collectionList.append(card);
}

/**
 * Загрузить зоны (один раз) и построить слои карты.
 * Load zones (once) and build the map layers.
 * @returns {Promise<void>}
 */
export async function loadMapZones() {
    if (zoneLoadPromise) return zoneLoadPromise;
    zoneLoadPromise = (async () => {
        try {
            const zoneData = await ZoneService.load();
            ['travel', 'prohibited', 'parking', 'collection'].forEach(key => zoneLayers[key] = L.layerGroup());
            addZonePolygon(zoneData.travel_boundary, 'travel', { color: '#2563eb', weight: 3, dashArray: '10 8', fillOpacity: 0.025 });
            zoneData.prohibited_zones.forEach(zone => addZonePolygon(zone, 'prohibited', { color: '#dc2626', weight: 3, dashArray: '6 4', fillColor: '#ef4444', fillOpacity: 0.3 }));
            zoneData.free_parkings.forEach(addParkingMarker);
            const collectionList = document.getElementById('collectionPointsList');
            collectionList.replaceChildren();
            (zoneData.collection_points || []).forEach(point => addCollectionPoint(point, collectionList));
            applyZoneFilter();
        } catch (error) {
            // Сбросить промис, чтобы следующий клик по слою повторил загрузку.
            // Reset the promise so the next layer click retries loading.
            zoneLoadPromise = null;
            showToast('Не удалось загрузить зоны. Нажмите на слой, чтобы повторить.', 'error');
            console.error(error);
        }
    })();
    return zoneLoadPromise;
}

/**
 * Показать/скрыть слои и маркеры машин по текущим фильтрам.
 * Show/hide layers and car markers according to the current filters.
 */
export function applyZoneFilter() {
    if (!map) return;
    Object.entries(zoneLayers).forEach(([key, layer]) => {
        // Запреты и внешняя граница видны всегда — как контекст. / Restrictions and the outer boundary are always visible as context.
        const visible = selectedZoneFilter === 'all' || key === selectedZoneFilter || key === 'travel' || key === 'prohibited';
        if (visible) layer.addTo(map); else map.removeLayer(layer);
    });
    carMarkers.forEach(({ marker, class: cls }) => {
        const visible = ['all', 'cars'].includes(selectedZoneFilter) && (activeFilter === 'all' || activeFilter === cls);
        if (visible) marker.addTo(map); else map.removeLayer(marker);
    });
    document.querySelectorAll('.zone-filter-btn').forEach(button => button.classList.toggle('active', button.dataset.layer === selectedZoneFilter));
}

/**
 * Выбрать фильтр слоёв карты.
 * Select the map layer filter.
 * @param {string} filter
 */
export async function setZoneFilter(filter) {
    selectedZoneFilter = filter;
    if (!map) initMap();
    await loadMapZones();
    applyZoneFilter();
    if (filter === 'travel' && zoneFeatures.travel) map.fitBounds(zoneFeatures.travel.layer.getBounds(), { padding: [24, 24] });
}

/**
 * Фильтр машин на карте по классу (из легенды).
 * Filter cars on the map by class (from the legend).
 * @param {string} cls
 */
export function filterCarClass(cls) { activeFilter = cls; setZoneFilter('cars'); }

/**
 * Переключить вкладку панели зон.
 * Switch the zones panel tab.
 * @param {string} tab
 */
export function switchZoneTab(tab) {
    document.querySelectorAll('.zones-tab-btn').forEach(button => button.classList.toggle('active', button.id === 'tabBtn-' + tab));
    document.querySelectorAll('.zones-tab-panel').forEach(panel => panel.classList.toggle('active', panel.id === 'tabPanel-' + tab));
}

/**
 * Приблизить карту к зоне и открыть её попап.
 * Zoom the map to a zone and open its popup.
 * @param {string} id
 */
export async function focusZone(id) {
    if (!map) initMap();
    await loadMapZones();
    const feature = zoneFeatures[id];
    if (!feature) return;
    await setZoneFilter(feature.type);
    map.fitBounds(feature.layer.getBounds(), { padding: [30, 30] });
    feature.layer.openPopup();
}

/**
 * Показать бесплатную парковку на карте.
 * Show a free parking on the map.
 * @param {string} id
 */
export async function focusParking(id) {
    await setZoneFilter('parking');
    const marker = parkingFeatures[id];
    if (!marker) return;
    map.setView(marker.getLatLng(), 16);
    marker.openPopup();
}

/**
 * Проверить точку и показать вердикт (запрет / вне зоны / пункт возврата / только проезд).
 * Check a point and show the verdict (prohibited / outside / collection / travel only).
 * @param {number} lat
 * @param {number} lng
 */
export function inspectZonePoint(lat, lng) {
    if (!ZoneService.data) return;
    const verdict = ZoneService.getVerdict(lat, lng);
    const box = document.getElementById('zoneVerdictBox');
    box.className = 'zone-verdict-box ' + verdict.state;
    box.style.display = 'flex';
    document.getElementById('verdictIcon').textContent = verdict.icon;
    document.getElementById('verdictTitle').textContent = verdict.title;
    document.getElementById('verdictDesc').textContent = verdict.text;
    const result = document.getElementById('inspectorResultBox');
    result.className = 'inspector-result show ' + (['outside', 'travel-only'].includes(verdict.state) ? 'warning' : verdict.state);
    result.textContent = `${lat.toFixed(5)}, ${lng.toFixed(5)} — ${verdict.title}. ${verdict.text}`;
    if (pointMarker) map.removeLayer(pointMarker);
    pointMarker = L.circleMarker([lat, lng], { radius: 7, color: '#111827', fillColor: '#fff', fillOpacity: 1, weight: 3, interactive: false }).addTo(map);
}

/** Скрыть вердикт и маркер точки. / Hide the verdict and the point marker. */
export function closeVerdict() {
    document.getElementById('zoneVerdictBox').style.display = 'none';
    if (pointMarker) { map.removeLayer(pointMarker); pointMarker = null; }
}

/**
 * Проверить заранее заданную точку из списка «Проверить».
 * Check a predefined point from the "Check" list.
 * @param {string} key - ключ из ZoneService.QUICK_LOCATIONS / key from ZoneService.QUICK_LOCATIONS
 */
export async function checkQuickLocation(key) {
    const location = ZoneService.QUICK_LOCATIONS[key];
    if (!location) return;
    await setZoneFilter('all');
    const [lat, lng] = location;
    map.setView([lat, lng], 13);
    inspectZonePoint(lat, lng);
}

/**
 * Свернуть/развернуть легенду карты.
 * Collapse/expand the map legend.
 * @param {HTMLElement} button
 */
export function toggleLegend(button) {
    const list = document.getElementById('legendItemsList');
    list.hidden = !list.hidden;
    button.textContent = list.hidden ? '[развернуть]' : '[свернуть]';
}

/**
 * Показать пункт возврата на карте.
 * Show a collection point on the map.
 * @param {string} id
 */
async function focusCollection(id) {
    await setZoneFilter('collection');
    const marker = collectionFeatures[id];
    if (!marker) return;
    map.setView(marker.getLatLng(), 18);
    marker.openPopup();
    document.getElementById('carMap').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
