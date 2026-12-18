/**
 * СЛОЙ ЛОГИКИ (Services): каталог автомобилей.
 * LOGIC LAYER: car catalogue.
 *
 * Раньше каталог дублировался в 6 местах (carData, ridePrices, prices, carLocations,
 * карточки в HTML, два <select>). Теперь единственный источник — GET /api/cars,
 * а этот сервис держит загруженную копию в памяти.
 * The catalogue used to be duplicated in 6 places (carData, ridePrices, prices, carLocations,
 * HTML cards, two <select>s). Now the only source is GET /api/cars and this service keeps
 * the loaded copy in memory.
 */
import { ApiClient } from '../data/api-client.js';

export const CarService = {
    /** Загруженные машины (в порядке от сервера). / Loaded cars (in server order). @type {object[]} */
    cars: [],

    /** Индекс машин по id. / Cars indexed by id. @type {Map<number, object>} */
    byId: new Map(),

    /** Индекс машин по названию. / Cars indexed by name. @type {Map<string, object>} */
    byName: new Map(),

    /** Промис текущей загрузки (чтобы не грузить дважды). / Pending load promise (to avoid double loading). */
    loadPromise: null,

    /**
     * Описание классов: буква маркера на карте и подпись группы в <select>.
     * Class descriptions: map marker letter and <select> group label.
     */
    CLASS_META: {
        economy: { letter: 'Э', group: '🚗 Эконом-класс', short: 'Эконом' },
        comfort: { letter: 'К', group: '🚙 Комфорт-класс', short: 'Комфорт' },
        business: { letter: 'Б', group: '🚘 Бизнес-класс', short: 'Бизнес' },
        premium: { letter: 'П', group: '🏎️ Премиум-класс', short: 'Премиум' },
    },

    /**
     * Загрузить автопарк с сервера (один раз; при ошибке можно повторить).
     * Load the fleet from the server (once; can be retried after an error).
     * @returns {Promise<object[]>}
     */
    load() {
        if (this.loadPromise) return this.loadPromise;
        this.loadPromise = ApiClient.getCars()
            .then(({ cars }) => {
                this.cars = cars;
                this.byId = new Map(cars.map(car => [car.id, car]));
                this.byName = new Map(cars.map(car => [car.name, car]));
                return cars;
            })
            .catch(error => {
                this.loadPromise = null;
                throw error;
            });
        return this.loadPromise;
    },

    /** Все машины. / All cars. @returns {object[]} */
    list() { return this.cars; },

    /** Машина по id (строка или число). / Car by id (string or number). @returns {object|undefined} */
    getById(id) { return this.byId.get(Number(id)); },

    /** Машина по названию модели. / Car by model name. @returns {object|undefined} */
    getByName(name) { return this.byName.get(name); },

    /**
     * Машины, сгруппированные по классу в порядке CLASS_META.
     * Cars grouped by class in CLASS_META order.
     * @returns {Array<[string, object[]]>}
     */
    groupedByClass() {
        return Object.keys(this.CLASS_META)
            .map(key => [key, this.cars.filter(car => car.classKey === key)])
            .filter(([, cars]) => cars.length > 0);
    },

    /**
     * Все точки машин на карте: одна запись на каждую стоянку.
     * All car points on the map: one entry per parking spot.
     * @returns {Array<{car: object, lat: number, lng: number}>}
     */
    mapPoints() {
        return this.cars.flatMap(car => car.locations.map(({ lat, lng }) => ({ car, lat, lng })));
    },
};

/**
 * Отформатировать сумму в рублях: 2100 → «2 100 ₽».
 * Format an amount in RUB: 2100 → "2 100 ₽".
 * @param {number} amount
 * @returns {string}
 */
export function formatRub(amount) {
    return Number(amount || 0).toLocaleString('ru-RU') + ' ₽';
}
