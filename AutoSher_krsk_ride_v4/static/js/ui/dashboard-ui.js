/**
 * СЛОЙ ПРЕДСТАВЛЕНИЯ (UI): личный кабинет — профиль, история броней, быстрая бронь.
 * PRESENTATION LAYER (UI): dashboard — profile, booking history, quick booking.
 */
import { AuthService } from '../services/auth-service.js';
import { BookingService } from '../services/booking-service.js';
import { formatRub } from '../services/car-service.js';
import { setFormBusy } from './auth-ui.js';
import {
    closeModal,
    escapeHtml,
    lockScroll,
    openModal,
    showToast,
    unlockScroll,
} from './ui-helpers.js';


/** Кнопки вкладок кабинета по порядку в HTML. / Dashboard tab buttons in HTML order. */
const DASHBOARD_TABS = ['profile', 'bookings', 'newbook'];

/**
 * Заполнить профиль и список броней данными текущего пользователя.
 * Fill the profile and booking list with the current user's data.
 */
export function updateDashboardUI() {
    const user = AuthService.currentUser;
    if (!user) return;
    document.getElementById('dashName').textContent = user.name;
    document.getElementById('dashEmail').textContent = user.email;
    document.getElementById('dashAvatar').textContent = AuthService.initial();
    document.getElementById('profName').textContent = user.name;
    document.getElementById('profEmail').textContent = user.email;
    renderBookings();
}

/**
 * Открыть кабинет на нужной вкладке (гостю — окно входа).
 * Open the dashboard on the given tab (guests get the login modal).
 * @param {string} [tab='profile']
 */
export function openDashboard(tab = 'profile') {
    if (!AuthService.isLoggedIn()) { openModal('login'); return; }
    document.getElementById('dashboardOverlay').classList.add('active');
    lockScroll();
    switchTab(tab);
    updateDashboardUI();
}

/** Закрыть кабинет. / Close the dashboard. */
export function closeDashboard() {
    document.getElementById('dashboardOverlay').classList.remove('active');
    unlockScroll();
}

/**
 * Переключить вкладку кабинета.
 * Switch dashboard tab.
 * @param {string} tab - profile | bookings | newbook
 */
export function switchTab(tab) {
    const buttons = document.querySelectorAll('.tab-btn');
    buttons.forEach((button, index) => button.classList.toggle('active', DASHBOARD_TABS[index] === tab));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    document.getElementById(`tab-${tab}`).classList.add('active');
    if (tab === 'bookings') renderBookings();
}

/**
 * HTML карточки одной брони.
 * HTML of one booking card.
 * @param {object} booking
 * @returns {string}
 */
function renderBookingCard(booking) {
    const isActive = booking.status === 'active';
    /** Кнопка действия в зависимости от статуса. / Action button depending on status. */
    let action = '';
    if (isActive) action = '<button class="btn btn-primary btn-sm booking-action" data-action="openActiveRide">Открыть поездку</button>';
    else if (booking.status === 'confirmed') action = `<button class="btn btn-primary btn-sm booking-action" data-action="startRide ${Number(booking.id)}">▶ Начать поездку</button>`;
    /** Итог для завершённой поездки (посчитан сервером). / Total for a finished ride (computed by the server). */
    const total = booking.status === 'completed' && booking.total != null
        ? `<p>💰 ${formatRub(booking.total)} · ${booking.durationMinutes} мин</p>` : '';
    return `<div class="booking-card ${isActive ? 'active-ride-card' : escapeHtml(booking.status)}">
        <h4>${escapeHtml(booking.car)}</h4>
        <p>📅 ${new Date(booking.date).toLocaleString('ru-RU')}</p>
        <p>💳 ${escapeHtml(BookingService.getTariffName(booking.tariff))}</p>
        <p>🆔 #${Number(booking.id)}</p>
        ${total}
        <span class="booking-status status-${escapeHtml(booking.status)}">${escapeHtml(BookingService.getStatusLabel(booking.status))}</span>
        ${action}
    </div>`;
}

/**
 * Загрузить брони с сервера и отрисовать список.
 * Load bookings from the server and render the list.
 */
async function renderBookings() {
    if (!AuthService.isLoggedIn()) return;
    const list = document.getElementById('bookingsList');
    try {
        const bookings = await BookingService.list();
        if (bookings.length === 0) {
            list.innerHTML = '<div class="empty-state"><span>📭</span><p>Нет активных бронирований.<br>Забронируйте первую поездку!</p></div>';
            return;
        }
        list.innerHTML = bookings.map(renderBookingCard).join('');
    } catch (error) {
        list.innerHTML = `<div class="empty-state"><span>⚠️</span><p>${escapeHtml(error.message)}</p></div>`;
    }
}

/**
 * Создать бронь и показать результат; общая часть для двух форм.
 * Create a booking and show the result; shared by both forms.
 * @param {HTMLFormElement} form
 * @param {string} carId
 * @param {string} tariff
 * @param {string} date
 * @returns {Promise<boolean>} успех / success
 */
async function createBookingFromForm(form, carId, tariff, date) {
    if (!carId) { showToast('Пожалуйста, выберите автомобиль!', 'error'); return false; }
    setFormBusy(form, true);
    try {
        await BookingService.create(carId, tariff, date);
        updateDashboardUI();
        return true;
    } catch (error) {
        showToast(error.message, 'error');
        return false;
    } finally {
        setFormBusy(form, false);
    }
}

/**
 * Отправка формы брони в модалке → POST /api/bookings.
 * Booking modal submit → POST /api/bookings.
 * @param {SubmitEvent} event
 */
export async function submitBooking(event) {
    event.preventDefault();
    const form = event.target;
    const ok = await createBookingFromForm(
        form,
        document.getElementById('bookCar').value,
        document.getElementById('bookTariff').value,
        document.getElementById('bookDate').value,
    );
    if (!ok) return;
    closeModal('book');
    showToast('Бронирование подтверждено!', 'success');
    form.reset();
}

/**
 * Отправка быстрой брони в кабинете → POST /api/bookings.
 * Dashboard quick booking submit → POST /api/bookings.
 * @param {SubmitEvent} event
 */
export async function submitQuickBook(event) {
    event.preventDefault();
    const form = event.target;
    const ok = await createBookingFromForm(
        form,
        document.getElementById('dashCarSelect').value,
        document.getElementById('dashTariffSelect').value,
        document.getElementById('dashDate').value,
    );
    if (!ok) return;
    showToast('Поездка забронирована!', 'success');
    form.reset();
    switchTab('bookings');
}
