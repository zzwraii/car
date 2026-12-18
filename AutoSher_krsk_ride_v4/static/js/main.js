/**
 * ТОЧКА ВХОДА клиентского приложения АвтоШер.
 * ENTRY POINT of the AutoSher client application.
 *
 * Единственный <script type="module">: импортирует остальные модули, связывает data-атрибуты
 * разметки с обработчиками и запускает инициализацию.
 * The only <script type="module">: imports the other modules, binds the markup's data
 * attributes to handlers and starts the initialisation.
 */
import { AuthService } from './services/auth-service.js';
import { CarService } from './services/car-service.js';
import { RideService } from './services/ride-service.js';
import { checkAuth, handleHeroCta, logout, submitLogin, submitRegister } from './ui/auth-ui.js';
import {
    filterCars,
    initCarActions,
    renderCarCards,
    renderCarSelects,
    selectTariffFromPricing,
} from './ui/cars-ui.js';
import { handleQuickReply, initChat, toggleChat } from './ui/chat-ui.js';
import {
    closeDashboard,
    openDashboard,
    submitBooking,
    submitQuickBook,
    switchTab,
} from './ui/dashboard-ui.js';
import { initLazyMap } from './ui/map-ui.js';
import { closeRide, finishRide, openActiveRide, startRide, toggleRideLock } from './ui/ride-ui.js';
import {
    closeMobile,
    closeModal,
    escapeHtml,
    initGlobalUiListeners,
    openModal,
    quickBooking,
    showToast,
    submitContact,
    switchModal,
    toggleFaq,
    toggleMobile,
    toggleUserDropdown,
} from './ui/ui-helpers.js';
import {
    checkQuickLocation,
    closeVerdict,
    filterCarClass,
    focusParking,
    focusZone,
    setZoneFilter,
    switchZoneTab,
    toggleLegend,
} from './ui/zones-ui.js';


/**
 * Загрузить автопарк и отрисовать каталог и списки выбора.
 * Load the fleet and render the catalogue and select lists.
 */
async function initCatalog() {
    try {
        const cars = await CarService.load();
        renderCarCards(cars);
        renderCarSelects();
    } catch (error) {
        document.getElementById('carsGrid').innerHTML = `<p class="cars-loading">Не удалось загрузить автопарк: ${escapeHtml(error.message)}</p>`;
        showToast('Не удалось загрузить автопарк', 'error');
    }
}

/**
 * Восстановить сессию пользователя и его активную поездку.
 * Restore the user's session and their active ride.
 */
async function initSession() {
    await AuthService.restore();
    if (AuthService.isLoggedIn()) await RideService.refresh().catch(() => null);
    checkAuth();
}

/**
 * Действия для data-action="имя арг1 арг2;имя2". Второй параметр — элемент с атрибутом.
 * Actions for data-action="name arg1 arg2;name2". The second parameter is the element.
 */
const ACTIONS = {
    openModal: ([type]) => openModal(type),
    closeModal: ([type]) => closeModal(type),
    switchModal: ([from, to]) => switchModal(from, to),
    toggleChat: () => toggleChat(),
    handleQuickReply: (args) => handleQuickReply(args.join(' ')),
    toggleUserDropdown: () => toggleUserDropdown(),
    toggleMobile: () => toggleMobile(),
    closeMobile: () => closeMobile(),
    toggleFaq: (args, element) => toggleFaq(element),
    handleHeroCta: () => handleHeroCta(),
    logout: () => logout(),
    openDashboard: ([tab]) => openDashboard(tab),
    closeDashboard: () => closeDashboard(),
    switchTab: ([tab]) => switchTab(tab),
    filterCars: ([cls], element) => filterCars(cls, element),
    selectTariffFromPricing: ([tariff]) => selectTariffFromPricing(tariff),
    startRide: ([bookingId]) => startRide(Number(bookingId)),
    openActiveRide: () => openActiveRide(),
    closeRide: () => closeRide(),
    toggleRideLock: () => toggleRideLock(),
    finishRide: () => finishRide(),
    setZoneFilter: ([filter]) => setZoneFilter(filter),
    switchZoneTab: ([tab]) => switchZoneTab(tab),
    filterCarClass: ([cls]) => filterCarClass(cls),
    focusZone: ([id]) => focusZone(id),
    focusParking: ([id]) => focusParking(id),
    closeVerdict: () => closeVerdict(),
    toggleLegend: (args, element) => toggleLegend(element),
};

/** Обработчики форм для data-submit. / Form handlers for data-submit. */
const SUBMITS = { quickBooking, submitContact, submitLogin, submitRegister, submitBooking, submitQuickBook };

/**
 * Делегированные обработчики data-action / data-submit / data-change.
 * Delegated data-action / data-submit / data-change handlers.
 */
function initDeclarativeHandlers() {
    // Фаза перехвата: Leaflet и модалки не мешают событию дойти. / Capture phase: nothing can stop the event first.
    document.addEventListener('click', event => {
        const element = event.target.closest('[data-action]');
        if (!element) return;
        element.dataset.action.split(';').forEach(call => {
            const [name, ...args] = call.split(' ');
            ACTIONS[name]?.(args, element);
        });
    }, true);
    document.addEventListener('submit', event => {
        SUBMITS[event.target.dataset.submit]?.(event);
    });
    document.addEventListener('change', event => {
        if (event.target.dataset.change === 'checkQuickLocation') checkQuickLocation(event.target.value);
    });
}

// Запуск после построения DOM. / Start once the DOM is built.
document.addEventListener('DOMContentLoaded', () => {
    initDeclarativeHandlers();
    initGlobalUiListeners();
    initCarActions();
    initChat();
    initLazyMap();
    initCatalog();
    initSession();
});
