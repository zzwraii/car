/**
 * СЛОЙ ЛОГИКИ (Services): бронирования.
 * LOGIC LAYER: bookings.
 *
 * Брони создаются и хранятся на сервере (POST/GET /api/bookings), а не в localStorage.
 * Bookings are created and stored on the server (POST/GET /api/bookings), not in localStorage.
 */
import { ApiClient } from '../data/api-client.js';

export const BookingService = {
    /** Названия тарифов. / Tariff names. */
    TARIFF_NAMES: { minute: 'Поминутный', hour: 'Пакет 2 часа', day: 'Суточный' },

    /** Подписи статусов брони. / Booking status labels. */
    STATUS_LABELS: {
        confirmed: '✅ Подтверждено',
        active: '🚗 Поездка идёт',
        completed: '✓ Завершена',
        pending: '⏳ Ожидание',
    },

    /**
     * Название тарифа по ключу.
     * Tariff name by key.
     * @param {string} key - minute | hour | day
     * @returns {string}
     */
    getTariffName(key) { return this.TARIFF_NAMES[key] || key; },

    /**
     * Подпись статуса брони.
     * Booking status label.
     * @param {string} status
     * @returns {string}
     */
    getStatusLabel(status) { return this.STATUS_LABELS[status] || status; },

    /**
     * Загрузить брони текущего пользователя (новые сверху).
     * Load the current user's bookings (newest first).
     * @returns {Promise<object[]>}
     */
    async list() {
        const { bookings } = await ApiClient.getBookings();
        return bookings;
    },

    /**
     * Создать бронь на сервере.
     * Create a booking on the server.
     * @param {number|string} carId - id машины / car id
     * @param {string} tariff       - minute | hour | day
     * @param {string} date         - значение datetime-local / datetime-local value
     * @returns {Promise<object>} созданная бронь / the created booking
     * @throws {ApiError}
     */
    async create(carId, tariff, date) {
        const { booking } = await ApiClient.createBooking({ carId: Number(carId), tariff, date });
        return booking;
    },
};
