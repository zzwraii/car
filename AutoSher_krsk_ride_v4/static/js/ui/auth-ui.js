/**
 * СЛОЙ ПРЕДСТАВЛЕНИЯ (UI): формы входа/регистрации и отображение состояния авторизации.
 * PRESENTATION LAYER (UI): login/register forms and auth state rendering.
 */
import { AuthService } from '../services/auth-service.js';
import { RideService } from '../services/ride-service.js';
import { closeDashboard, openDashboard, updateDashboardUI } from './dashboard-ui.js';
import { closeRide } from './ride-ui.js';
import { closeModal, openModal, showToast, toggleUserDropdown } from './ui-helpers.js';


/**
 * Показать/скрыть элементы для гостя и для вошедшего пользователя.
 * Show/hide guest-only and signed-in-only elements.
 */
export function checkAuth() {
    const guestElements = document.querySelectorAll('.guest-only, .guest-mobile-btn');
    const authElements = document.querySelectorAll('.auth-only, .auth-mobile-btn');
    const heroCta = document.getElementById('heroCtaBtn');
    if (AuthService.isLoggedIn()) {
        guestElements.forEach(el => el.classList.add('hidden'));
        authElements.forEach(el => el.classList.remove('hidden'));
        document.getElementById('userNameHeader').textContent = AuthService.firstName();
        document.getElementById('userAvatarHeader').textContent = AuthService.initial();
        heroCta.textContent = 'Личный кабинет';
        heroCta.onclick = () => openDashboard('newbook');
        updateDashboardUI();
    } else {
        guestElements.forEach(el => el.classList.remove('hidden'));
        authElements.forEach(el => el.classList.add('hidden'));
        heroCta.textContent = 'Начать поездку';
        heroCta.onclick = () => openModal('register');
    }
}

/**
 * Кнопка в hero: кабинет для вошедших, регистрация для гостей.
 * Hero button: dashboard for signed-in users, sign-up for guests.
 */
export function handleHeroCta() {
    if (AuthService.isLoggedIn()) openDashboard('newbook'); else openModal('register');
}

/**
 * Заблокировать кнопку отправки формы на время запроса (защита от двойного клика).
 * Disable the form's submit button during a request (double-click protection).
 * @param {HTMLFormElement} form
 * @param {boolean} busy
 */
export function setFormBusy(form, busy) {
    const submit = form.querySelector('[type="submit"]');
    if (submit) submit.disabled = busy;
}

/**
 * Отправка формы регистрации → POST /api/register.
 * Register form submit → POST /api/register.
 * @param {SubmitEvent} event
 */
export async function submitRegister(event) {
    event.preventDefault();
    const form = event.target;
    const name = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPass').value;
    setFormBusy(form, true);
    try {
        await AuthService.register(name, email, password);
        closeModal('register');
        checkAuth();
        showToast('Регистрация успешна! Добро пожаловать.', 'success');
        form.reset();
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        setFormBusy(form, false);
    }
}

/**
 * Отправка формы входа → POST /api/login.
 * Login form submit → POST /api/login.
 * @param {SubmitEvent} event
 */
export async function submitLogin(event) {
    event.preventDefault();
    const form = event.target;
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPass').value;
    setFormBusy(form, true);
    try {
        await AuthService.login(email, password);
        await RideService.refresh().catch(() => null);
        closeModal('login');
        checkAuth();
        showToast('Вы успешно вошли в аккаунт!', 'success');
        form.reset();
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        setFormBusy(form, false);
    }
}

/**
 * Выход из аккаунта → POST /api/logout.
 * Sign out → POST /api/logout.
 */
export async function logout() {
    try {
        await AuthService.logout();
    } catch (error) {
        console.error(error);
    }
    RideService.setSnapshot(null);
    closeRide();
    checkAuth();
    closeDashboard();
    toggleUserDropdown(true);
    showToast('Вы вышли из аккаунта', 'success');
}
