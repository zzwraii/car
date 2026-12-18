/**
 * СЛОЙ ЛОГИКИ (Services): активная поездка.
 * LOGIC LAYER: active ride.
 *
 * Время старта/финиша и стоимость считает сервер. Клиент только показывает таймер,
 * досчитывая секунды от последнего снимка сервера.
 * Start/finish times and cost are computed by the server. The client only shows a timer,
 * adding seconds since the last server snapshot.
 */
import { ApiClient } from '../data/api-client.js';

export const RideService = {
    /** Последний снимок активной поездки от сервера или null. / Last server snapshot of the active ride, or null. */
    ride: null,

    /** Время (Date.now()) получения снимка. / Time (Date.now()) the snapshot was received. */
    syncedAt: 0,

    /**
     * Сохранить снимок поездки.
     * Store a ride snapshot.
     * @param {object|null} ride
     */
    setSnapshot(ride) {
        this.ride = ride && ride.status === 'active' ? ride : null;
        this.syncedAt = Date.now();
    },

    /**
     * Обновить активную поездку с сервера.
     * Refresh the active ride from the server.
     * @returns {Promise<object|null>}
     */
    async refresh() {
        const { ride } = await ApiClient.getActiveRide();
        this.setSnapshot(ride);
        return this.ride;
    },

    /**
     * Начать поездку по брони (время старта фиксирует сервер).
     * Start a ride for a booking (the server records the start time).
     * @param {number} bookingId
     * @returns {Promise<object>}
     * @throws {ApiError}
     */
    async start(bookingId) {
        const { ride } = await ApiClient.startRide(bookingId);
        this.setSnapshot(ride);
        return ride;
    },

    /**
     * Завершить текущую поездку; сервер возвращает итоговую стоимость в поле total.
     * Finish the current ride; the server returns the final cost in the total field.
     * @param {{lat: number, lng: number}} location - где находится машина / where the car is
     * @returns {Promise<object>} завершённая поездка / the finished ride
     * @throws {ApiError}
     */
    async finish({ lat, lng }) {
        const { ride } = await ApiClient.finishRide(this.ride ? this.ride.id : undefined, lat, lng);
        this.setSnapshot(null);
        return ride;
    },

    /** Есть ли активная поездка. / Whether a ride is active. @returns {boolean} */
    isActive() { return Boolean(this.ride); },

    /**
     * Прошедшие секунды: значение сервера + время с момента снимка.
     * Elapsed seconds: server value + time since the snapshot.
     * @returns {number}
     */
    elapsedSeconds() {
        if (!this.ride) return 0;
        return this.ride.elapsedSeconds + Math.floor((Date.now() - this.syncedAt) / 1000);
    },

    /**
     * Текущая стоимость по последнему расчёту сервера.
     * Current cost as last computed by the server.
     * @returns {number}
     */
    currentCost() { return this.ride ? this.ride.currentCost : 0; },
};

/**
 * Формат длительности ЧЧ:ММ:СС.
 * Duration format HH:MM:SS.
 * @param {number} totalSeconds
 * @returns {string}
 */
export function formatDuration(totalSeconds) {
    /** Дополнить число нулём до двух знаков. / Pad a number to two digits. */
    const pad = value => String(value).padStart(2, '0');
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}
