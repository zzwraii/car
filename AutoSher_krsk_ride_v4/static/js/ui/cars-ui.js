/**
 * СЛОЙ ПРЕДСТАВЛЕНИЯ (UI): каталог машин — карточки, списки выбора, окно «Информация», бронь.
 * PRESENTATION LAYER (UI): car catalogue — cards, select lists, "Info" modal, booking.
 *
 * Все данные берутся из CarService (то есть из GET /api/cars).
 * All data comes from CarService (i.e. from GET /api/cars).
 */
import { AuthService } from '../services/auth-service.js';
import { CarService, formatRub } from '../services/car-service.js';
import { closeMapPopup } from './map-ui.js';
import { closeModal, escapeHtml, observeFadeIn, openModal, showToast } from './ui-helpers.js';


/**
 * HTML одной карточки автомобиля (повторяет прежнюю статичную вёрстку).
 * HTML of one car card (matches the previous static markup).
 * @param {object} car
 * @returns {string}
 */
function renderCarCard(car) {
    // Цвет бейджа задаёт cardBadgeClass из БД (например, комфорт → «Популярный», popular).
    // Badge colour comes from cardBadgeClass in the DB (e.g. comfort → "Популярный", popular).
    return `
        <div class="car-card fade-in" data-class="${escapeHtml(car.classKey)}">
            <div class="car-image">
                <img src="${escapeHtml(car.image)}" alt="${escapeHtml(car.name)}" loading="lazy">
                <span class="car-badge ${escapeHtml(car.cardBadgeClass)}">${escapeHtml(car.badgeLabel)}</span>
            </div>
            <div class="car-info">
                <h3>${escapeHtml(car.name)}</h3>
                <div class="car-class">${escapeHtml(car.class)}</div>
                <div class="car-specs">
                    <span class="car-spec"><span class="car-spec-icon">⚙️</span> ${escapeHtml(car.shortTransmission)}</span>
                    <span class="car-spec"><span class="car-spec-icon">⛽</span> ${escapeHtml(car.shortFuel)}</span>
                    <span class="car-spec"><span class="car-spec-icon">👥</span> ${escapeHtml(car.seats)} мест</span>
                </div>
                <div class="car-pricing">
                    <div class="car-price">${escapeHtml(car.pricePerMin)} ₽ <small>/ мин</small></div>
                    <button class="btn btn-primary btn-sm" data-car-action="book" data-car-id="${car.id}">Забронировать</button>
                </div>
                <div class="car-buttons">
                    <button class="btn btn-info btn-sm" data-car-action="info" data-car-id="${car.id}">ℹ️ Информация</button>
                </div>
                <div class="car-prices-mini">
                    <div>📦 2 часа: ~${formatRub(car.priceHour)}</div>
                    <div>📅 Сутки: ~${formatRub(car.priceDay)}</div>
                </div>
            </div>
        </div>`;
}

/**
 * Отрисовать все карточки в #carsGrid.
 * Render all cards into #carsGrid.
 * @param {object[]} cars
 */
export function renderCarCards(cars) {
    const grid = document.getElementById('carsGrid');
    grid.innerHTML = cars.map(renderCarCard).join('');
    observeFadeIn(grid);
}

/**
 * Заполнить оба списка выбора машины (модалка брони и быстрая бронь в кабинете).
 * Fill both car select lists (booking modal and dashboard quick booking).
 */
export function renderCarSelects() {
    const groups = CarService.groupedByClass();

    // Модалка: группы <optgroup> по классам. / Modal: <optgroup> per class.
    const bookSelect = document.getElementById('bookCar');
    bookSelect.innerHTML = '<option value="">— Выберите автомобиль —</option>' + groups.map(([key, cars]) =>
        `<optgroup label="${escapeHtml(CarService.CLASS_META[key].group)}">${cars.map(car =>
            `<option value="${car.id}">${escapeHtml(car.name)} — ${car.pricePerMin} ₽/мин</option>`).join('')}</optgroup>`,
    ).join('');

    // Кабинет: плоский список с эмодзи и коротким классом. / Dashboard: flat list with emoji and short class.
    const dashSelect = document.getElementById('dashCarSelect');
    dashSelect.innerHTML = groups.flatMap(([key, cars]) => cars.map(car =>
        `<option value="${car.id}">${escapeHtml(car.emoji)} ${escapeHtml(car.name)} (${escapeHtml(CarService.CLASS_META[key].short)}) — ${car.pricePerMin} ₽/мин</option>`,
    )).join('');
}

/**
 * Фильтр карточек по классу.
 * Filter cards by class.
 * @param {string} cls          - all | economy | comfort | business | premium
 * @param {HTMLElement} [button] - нажатая кнопка фильтра / the clicked filter button
 */
export function filterCars(cls, button) {
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    if (button) button.classList.add('active');
    document.querySelectorAll('.car-card').forEach(card => {
        card.style.display = (cls === 'all' || card.dataset.class === cls) ? 'block' : 'none';
    });
}

/**
 * Найти машину по id или названию (для совместимости со старыми вызовами по имени).
 * Find a car by id or name (for compatibility with old calls by name).
 * @param {number|string} carRef
 * @returns {object|undefined}
 */
function resolveCar(carRef) {
    return CarService.getById(carRef) || CarService.getByName(carRef);
}

/**
 * Открыть окно с характеристиками и ценами машины.
 * Open the modal with the car's specs and prices.
 * @param {number|string} carRef - id или название / id or name
 */
function openInfoModal(carRef) {
    const car = resolveCar(carRef);
    if (!car) return;
    /** Пары «подпись — значение» для сетки характеристик. / "Label — value" pairs for the specs grid. */
    const specs = [
        ['Год выпуска', car.year], ['Двигатель', car.engine], ['Коробка', car.transmission],
        ['Топливо', car.fuel], ['Расход', car.consumption], ['Багажник', car.trunk], ['Разгон 0-100', car.acceleration],
    ];
    document.getElementById('infoContent').innerHTML = `
        <div class="info-modal-header">
            <div class="info-modal-emoji">${escapeHtml(car.emoji)}</div>
            <div class="info-modal-title"><h2>${escapeHtml(car.name)}</h2><span class="car-class-badge ${escapeHtml(car.badgeClass)}">${escapeHtml(car.class)}</span></div>
        </div>
        <div class="info-specs-grid">${specs.map(([label, value]) =>
            `<div class="info-spec-item"><div class="info-spec-label">${label}</div><div class="info-spec-value">${escapeHtml(value)}</div></div>`).join('')}</div>
        <div class="info-features-list"><h3>Оснащение</h3><ul>${car.features.map(feature => `<li>${escapeHtml(feature)}</li>`).join('')}</ul></div>
        <h3 style="margin-bottom:12px;">Стоимость аренды</h3>
        <table class="info-pricing-table">
            <tr><th>Поминутно</th><td>${car.pricePerMin} ₽/мин</td></tr>
            <tr><th>Пакет 2 часа</th><td>~${formatRub(car.priceHour)}</td></tr>
            <tr><th>Сутки</th><td>~${formatRub(car.priceDay)}</td></tr>
        </table>
        <button class="btn btn-primary" style="width:100%; justify-content:center;" data-car-action="info-book" data-car-id="${car.id}">Забронировать этот автомобиль</button>`;
    openModal('info');
}

/**
 * Открыть модалку брони с выбранной машиной (только для вошедших).
 * Open the booking modal with the chosen car (signed-in users only).
 * @param {number|string} carRef - id или название / id or name
 */
function openBooking(carRef) {
    if (!AuthService.isLoggedIn()) {
        showToast('Для бронирования необходимо войти в аккаунт', 'error');
        setTimeout(() => openModal('login'), 1000);
        return;
    }
    const car = resolveCar(carRef);
    openModal('book');
    document.getElementById('bookCar').value = car ? String(car.id) : '';
    document.getElementById('bookName').value = AuthService.currentUser.name;
}

/**
 * Выбрать тариф из блока «Тарифы» и открыть бронь.
 * Pick a tariff from the "Pricing" block and open booking.
 * @param {string} tariffType - minute | hour | day
 */
export function selectTariffFromPricing(tariffType) {
    if (!AuthService.isLoggedIn()) {
        showToast('Для выбора тарифа необходимо войти в аккаунт', 'error');
        openModal('login');
        return;
    }
    openModal('book');
    document.getElementById('bookTariff').value = tariffType;
    document.getElementById('bookName').value = AuthService.currentUser.name;
    showToast('Тариф выбран! Теперь выберите автомобиль.', 'success');
}

/**
 * Делегированный обработчик кнопок машин (карточки, попапы карты, окно «Информация»).
 * Delegated handler for car buttons (cards, map popups, "Info" modal).
 * Вместо onclick="openBooking('Имя')" — data-атрибуты: безопасно для любых названий.
 * Instead of onclick="openBooking('Name')" — data attributes: safe for any name.
 */
export function initCarActions() {
    document.addEventListener('click', event => {
        const button = event.target.closest('[data-car-action]');
        if (!button) return;
        const carId = button.dataset.carId;
        switch (button.dataset.carAction) {
            case 'book': closeMapPopup(); openBooking(carId); break;
            case 'info': closeMapPopup(); openInfoModal(carId); break;
            case 'info-book': closeModal('info'); openBooking(carId); break;
        }
    });
}
