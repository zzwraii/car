/**
 * СЛОЙ ПРЕДСТАВЛЕНИЯ (UI): экран активной поездки — таймер, стоимость, замок, завершение.
 * PRESENTATION LAYER (UI): active ride screen — timer, cost, lock, finish.
 */
import { AuthService } from '../services/auth-service.js';
import { CarService, formatRub } from '../services/car-service.js';
import { RideService, formatDuration } from '../services/ride-service.js';
import { ZoneService } from '../services/zone-service.js';
import { openDashboard, updateDashboardUI } from './dashboard-ui.js';
import { lockScroll, openModal, showToast, unlockScroll } from './ui-helpers.js';


/** Интервал обновления таймера на экране (1 с). / On-screen timer interval (1 s). */
let rideTimerInterval = null;

/** Интервал запроса актуальной стоимости у сервера. / Interval for fetching the current cost from the server. */
let rideSyncInterval = null;

/** Как часто спрашивать сервер о стоимости, мс. / How often to ask the server for the cost, ms. */
const RIDE_SYNC_MS = 10000;

/** Закрыт ли автомобиль (демо, на сервер не отправляется). / Whether the car is locked (demo, not sent to the server). */
let rideLocked = false;

/**
 * Начать поездку по брони → POST /api/rides/start.
 * Start a ride for a booking → POST /api/rides/start.
 * @param {number} bookingId
 */
export async function startRide(bookingId) {
    if (!AuthService.isLoggedIn()) { openModal('login'); return; }
    try {
        await RideService.start(bookingId);
        openActiveRide();
        updateDashboardUI();
        showToast('Поездка началась!', 'success');
    } catch (error) {
        showToast(error.message, 'error');
        // Если уже есть другая активная поездка — показать её. / If another ride is active, show it.
        if (error.status === 409) {
            await RideService.refresh().catch(() => null);
            if (RideService.isActive()) openActiveRide();
        }
    }
}

/**
 * Открыть экран текущей поездки.
 * Open the current ride screen.
 */
export async function openActiveRide() {
    if (!RideService.isActive()) await RideService.refresh().catch(() => null);
    const ride = RideService.ride;
    if (!ride) { showToast('Активной поездки нет', 'error'); return; }
    const car = CarService.getById(ride.carId) || {};
    document.getElementById('rideCarName').textContent = ride.car;
    document.getElementById('rideCarClass').textContent = car.class || 'Автомобиль';
    document.getElementById('rideCarEmoji').textContent = car.emoji || '🚗';
    document.getElementById('rideBookingId').textContent = '#' + ride.id;
    document.getElementById('rideStartedAt').textContent = 'Начата ' + new Date(ride.startedAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    document.getElementById('rideOverlay').classList.add('active');
    lockScroll();
    updateRideTimer();
    fillReturnPoints().catch(() => showToast('Не удалось загрузить пункты возврата', 'error'));
    clearInterval(rideTimerInterval);
    clearInterval(rideSyncInterval);
    rideTimerInterval = setInterval(updateRideTimer, 1000);
    rideSyncInterval = setInterval(() => RideService.refresh().then(updateRideTimer).catch(() => null), RIDE_SYNC_MS);
}

/**
 * Обновить таймер и стоимость на экране поездки.
 * Update the timer and cost on the ride screen.
 */
function updateRideTimer() {
    if (!RideService.isActive()) return;
    document.getElementById('rideTimer').textContent = formatDuration(RideService.elapsedSeconds());
    document.getElementById('rideCost').textContent = formatRub(RideService.currentCost());
}

/**
 * Закрыть/открыть автомобиль (демо-кнопка).
 * Lock/unlock the car (demo button).
 */
export function toggleRideLock() {
    rideLocked = !rideLocked;
    document.getElementById('rideLockBtn').textContent = rideLocked ? '🔒 Открыть авто' : '🔓 Закрыть авто';
    showToast(rideLocked ? 'Автомобиль закрыт' : 'Автомобиль открыт', 'success');
}

/**
 * Свернуть экран поездки (поездка продолжается).
 * Hide the ride screen (the ride continues).
 */
export function closeRide() {
    document.getElementById('rideOverlay').classList.remove('active');
    unlockScroll();
    clearInterval(rideTimerInterval);
    clearInterval(rideSyncInterval);
}

/**
 * Заполнить список мест возврата пунктами из зон (один раз).
 * Fill the return location list with collection points (once).
 */
async function fillReturnPoints() {
    const select = document.getElementById('rideReturnPoint');
    if (select.options.length > 1) return;
    const zones = ZoneService.data || await ZoneService.load();
    if (select.options.length > 1) return;
    (zones.collection_points || []).forEach(point => {
        select.add(new Option(`🛠 Демо: ${point.district} район, ${point.name}`, point.id));
    });
}

/**
 * Координаты машины: выбранный демо-пункт или GPS устройства (телематики у демо нет).
 * Car coordinates: the chosen demo point or the device GPS (the demo has no telematics).
 * @returns {Promise<{lat: number, lng: number}>}
 */
function getReturnLocation() {
    const pointId = document.getElementById('rideReturnPoint').value;
    if (pointId) {
        const point = ZoneService.data.collection_points.find(item => item.id === pointId);
        return Promise.resolve({ lat: point.lat, lng: point.lng });
    }
    const failure = new Error('Не удалось определить местоположение. Разрешите доступ к GPS или выберите демо-пункт.');
    if (!navigator.geolocation) return Promise.reject(failure);
    return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(
        ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
        () => reject(failure),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    ));
}

/**
 * Завершить поездку → POST /api/rides/finish; место проверяет и итог считает сервер.
 * Finish the ride → POST /api/rides/finish; the server checks the location and computes the total.
 */
export async function finishRide() {
    const button = document.querySelector('.ride-end-btn');
    if (button.disabled) return;
    button.disabled = true;
    try {
        const ride = await RideService.finish(await getReturnLocation());
        closeRide();
        updateDashboardUI();
        showToast(`Поездка завершена — ${formatRub(ride.total)}`, 'success');
        setTimeout(() => openDashboard('bookings'), 700);
    } catch (error) {
        showToast(error.message, 'error');
    } finally {
        button.disabled = false;
    }
}
