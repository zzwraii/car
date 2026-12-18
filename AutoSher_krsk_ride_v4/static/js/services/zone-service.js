/**
 * СЛОЙ ЛОГИКИ (Services): геометрия зон и правила завершения аренды.
 * LOGIC LAYER: zone geometry and ride-ending rules.
 *
 * Вынесено из zones.js: здесь нет работы с DOM и Leaflet, только данные и правила.
 * Extracted from zones.js: no DOM or Leaflet here, only data and rules.
 */
import { ApiClient } from '../data/api-client.js';

export const ZoneService = {
    /** Загруженные зоны из /api/zones или null. / Zones loaded from /api/zones, or null. */
    data: null,

    /**
     * Быстрые точки для вкладки «Проверить»: ключ → [lat, lng].
     * Quick points for the "Check" tab: key → [lat, lng].
     */
    QUICK_LOCATIONS: {
        center: [56.009, 92.852], vzletka: [56.0505, 92.9035], airport: [56.1725, 92.4828],
        sfu: [56.004, 92.772], tatyshev: [56.029, 92.946], stolby: [55.92, 92.79],
        gremyachaya: [56, 92.735], kraz: [56.085, 93.02], pashenny: [55.98, 92.87],
        solnechny: [56.12, 92.93], divnogorsk: [55.957, 92.37],
    },

    /**
     * Загрузить зоны с сервера.
     * Load zones from the server.
     * @returns {Promise<object>}
     * @throws {ApiError}
     */
    async load() {
        this.data = await ApiClient.getZones();
        return this.data;
    },

    /**
     * Лежит ли точка внутри многоугольника (ray casting); граница считается внутренней.
     * Whether a point is inside a polygon (ray casting); the edge counts as inside.
     * @param {number} lat
     * @param {number} lng
     * @param {Array<[number, number]>} polygon - вершины [lat, lng] / vertices [lat, lng]
     * @returns {boolean}
     */
    pointInZone(lat, lng, polygon) {
        let inside = false;
        for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const [ay, ax] = polygon[j], [by, bx] = polygon[i];
            // Векторное произведение ≈ 0 и точка в габаритах ребра → точка на границе.
            // Cross product ≈ 0 and point within the edge's bounding box → point is on the edge.
            const cross = (lng - ax) * (by - ay) - (lat - ay) * (bx - ax);
            if (Math.abs(cross) < 1e-10 && lng >= Math.min(ax, bx) && lng <= Math.max(ax, bx) && lat >= Math.min(ay, by) && lat <= Math.max(ay, by)) return true;
            if ((ay > lat) !== (by > lat) && lng < (bx - ax) * (lat - ay) / (by - ay) + ax) inside = !inside;
        }
        return inside;
    },

    /**
     * Вердикт для точки: можно ли ехать и завершать аренду.
     * Verdict for a point: whether driving and ending the rental are allowed.
     *
     * Приоритет: запретная зона → вне границы → пункт возврата → только проезд.
     * Priority: prohibited zone → outside boundary → collection point → travel only.
     *
     * @param {number} lat
     * @param {number} lng
     * @returns {{state: string, icon: string, title: string, text: string}}
     */
    getVerdict(lat, lng) {
        const zones = this.data;
        const prohibited = zones.prohibited_zones.find(zone => this.pointInZone(lat, lng, zone.coordinates));
        if (prohibited) return { state: 'prohibited', icon: '⛔', title: 'Движение и завершение запрещены', text: prohibited.name + '. ' + prohibited.warning };
        if (!this.pointInZone(lat, lng, zones.travel_boundary.coordinates)) return { state: 'outside', icon: '🚫', title: 'За границей зоны поездок', text: 'Поездка и завершение аренды за пределами территории сервиса недоступны.' };
        const collection = (zones.collection_points || []).find(point => this.pointInZone(lat, lng, point.coordinates));
        if (collection) return { state: 'collection', icon: '🛠', title: 'Можно завершить аренду в пункте возврата', text: collection.name + '. ' + collection.rule + ' Выбор точки не отправляет заявку на забор.' };
        return { state: 'travel-only', icon: '⚠️', title: 'Можно ехать, завершать аренду нельзя', text: 'Для завершения аренды выберите отмеченный пункт возврата «С». Обычная бесплатная парковка вне пункта возврата не подходит для передачи машины сотруднику.' };
    },
};
