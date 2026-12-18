/**
 * СЛОЙ ДАННЫХ (Data): единственное место, где клиент обращается к серверу.
 * DATA LAYER: the only place where the client talks to the server.
 *
 * Все остальные слои получают данные только через ApiClient.
 * All other layers get data only through ApiClient.
 */


/**
 * Ошибка HTTP-запроса к API с текстом от сервера.
 * API HTTP request error carrying the server's message.
 */
class ApiError extends Error {
    /**
     * @param {string} message - текст ошибки для пользователя / user-facing error text
     * @param {number} status  - HTTP-код ответа (0 — нет сети) / HTTP status (0 — network failure)
     */
    constructor(message, status) {
        super(message);
        /** Имя класса ошибки. / Error class name. */
        this.name = 'ApiError';
        /** HTTP-код ответа. / HTTP response status. */
        this.status = status;
    }
}

/**
 * Клиент REST API АвтоШер.
 * AutoSher REST API client.
 */
export const ApiClient = {
    /**
     * Выполнить JSON-запрос к API.
     * Perform a JSON request to the API.
     *
     * @param {string} method - HTTP-метод / HTTP method
     * @param {string} url    - путь, например '/api/cars' / path, e.g. '/api/cars'
     * @param {object} [body] - тело запроса (будет сериализовано в JSON) / request body (serialised to JSON)
     * @returns {Promise<object>} разобранный JSON ответа / parsed JSON response
     * @throws {ApiError} при сетевой ошибке или коде ответа не 2xx / on network error or non-2xx status
     */
    async request(method, url, body) {
        /** Настройки fetch. / fetch options. */
        const options = {
            method,
            credentials: 'same-origin',
            headers: { 'Accept': 'application/json' },
        };
        if (body !== undefined) {
            options.headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(body);
        }
        let response;
        try {
            response = await fetch(url, options);
        } catch (networkError) {
            throw new ApiError('Нет связи с сервером', 0);
        }
        /** Тело ответа (пустой объект, если не JSON). / Response body (empty object if not JSON). */
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new ApiError(data.error || `Ошибка сервера (${response.status})`, response.status);
        }
        return data;
    },

    // ===== AUTH / АВТОРИЗАЦИЯ =====

    /** Регистрация. / Sign up. @returns {Promise<{user: object}>} */
    register(name, email, password) { return this.request('POST', '/api/register', { name, email, password }); },

    /** Вход. / Sign in. @returns {Promise<{user: object}>} */
    login(email, password) { return this.request('POST', '/api/login', { email, password }); },

    /** Выход. / Sign out. @returns {Promise<{ok: boolean}>} */
    logout() { return this.request('POST', '/api/logout', {}); },

    /** Текущий пользователь по cookie-сессии. / Current user from the session cookie. @returns {Promise<{user: object|null}>} */
    me() { return this.request('GET', '/api/me'); },

    // ===== CARS & ZONES / АВТОПАРК И ЗОНЫ =====

    /** Автопарк из БД. / Fleet from the DB. @returns {Promise<{cars: object[]}>} */
    getCars() { return this.request('GET', '/api/cars'); },

    /** Зоны карты. / Map zones. @returns {Promise<object>} */
    getZones() { return this.request('GET', '/api/zones'); },

    // ===== BOOKINGS / БРОНИРОВАНИЯ =====

    /** Брони текущего пользователя. / Current user's bookings. @returns {Promise<{bookings: object[]}>} */
    getBookings() { return this.request('GET', '/api/bookings'); },

    /**
     * Создать бронь. / Create a booking.
     * @param {{carId: number, tariff: string, date: string}} booking
     * @returns {Promise<{booking: object}>}
     */
    createBooking(booking) { return this.request('POST', '/api/bookings', booking); },

    // ===== RIDES / ПОЕЗДКИ =====

    /** Активная поездка или null. / Active ride or null. @returns {Promise<{ride: object|null}>} */
    getActiveRide() { return this.request('GET', '/api/rides/active'); },

    /** Начать поездку. / Start a ride. @returns {Promise<{ride: object}>} */
    startRide(bookingId) { return this.request('POST', '/api/rides/start', { bookingId }); },

    /** Завершить поездку (сервер считает итог). / Finish a ride (server computes the total). @returns {Promise<{ride: object}>} */
    finishRide(bookingId, lat, lng) { return this.request('POST', '/api/rides/finish', { bookingId, lat, lng }); },
};
