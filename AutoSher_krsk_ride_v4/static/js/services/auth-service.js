/**
 * СЛОЙ ЛОГИКИ (Services): состояние авторизации на клиенте.
 * LOGIC LAYER: client-side authentication state.
 *
 * Пароли больше не хранятся в localStorage: сервер хеширует их и держит сессию в cookie.
 * Passwords are no longer kept in localStorage: the server hashes them and keeps the session in a cookie.
 */
import { ApiClient } from '../data/api-client.js';

export const AuthService = {
    /** Текущий пользователь {id, name, email} или null. / Current user {id, name, email} or null. */
    currentUser: null,

    /**
     * Восстановить пользователя по cookie-сессии при загрузке страницы.
     * Restore the user from the session cookie on page load.
     * @returns {Promise<object|null>}
     */
    async restore() {
        try {
            const { user } = await ApiClient.me();
            this.currentUser = user;
        } catch (error) {
            this.currentUser = null;
        }
        return this.currentUser;
    },

    /**
     * Зарегистрироваться и сразу войти.
     * Sign up and sign in immediately.
     * @throws {ApiError}
     */
    async register(name, email, password) {
        const { user } = await ApiClient.register(name, email, password);
        this.currentUser = user;
        return user;
    },

    /**
     * Войти по email и паролю.
     * Sign in with email and password.
     * @throws {ApiError}
     */
    async login(email, password) {
        const { user } = await ApiClient.login(email, password);
        this.currentUser = user;
        return user;
    },

    /**
     * Выйти из аккаунта (локальное состояние сбрасывается даже при ошибке сети).
     * Sign out (local state is reset even on a network error).
     */
    async logout() {
        try {
            await ApiClient.logout();
        } finally {
            this.currentUser = null;
        }
    },

    /** Вошёл ли пользователь. / Whether the user is signed in. @returns {boolean} */
    isLoggedIn() { return Boolean(this.currentUser); },

    /** Имя без фамилии для шапки. / First name for the header. @returns {string} */
    firstName() { return this.currentUser ? this.currentUser.name.split(' ')[0] : ''; },

    /** Первая буква имени для аватара. / First letter of the name for the avatar. @returns {string} */
    initial() { return this.currentUser ? this.currentUser.name.charAt(0).toUpperCase() : ''; },
};
