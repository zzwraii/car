/**
 * СЛОЙ ПРЕДСТАВЛЕНИЯ (UI): общие помощники интерфейса — модалки, тосты, меню, FAQ, прокрутка.
 * PRESENTATION LAYER (UI): shared UI helpers — modals, toasts, menus, FAQ, scrolling.
 */

/** Таймер скрытия тоста (чтобы новый тост не прятался раньше времени). / Toast hide timer (so a new toast is not hidden early). */
let toastHideTimer = null;

/** Наблюдатель анимации появления блоков .fade-in. / Observer for .fade-in appear animation. */
let fadeInObserver = null;

/**
 * Экранировать текст для вставки в HTML.
 * Escape text for insertion into HTML.
 * @param {*} value
 * @returns {string}
 */
export function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Запретить прокрутку страницы под оверлеем. / Lock page scroll under an overlay. */
export function lockScroll() { document.body.style.overflow = 'hidden'; }

/** Вернуть прокрутку страницы. / Restore page scroll. */
export function unlockScroll() { document.body.style.overflow = ''; }

/**
 * Открыть модальное окно #modal-{type}.
 * Open the #modal-{type} modal.
 * @param {string} type - login | register | book | info
 */
export function openModal(type) { document.getElementById(`modal-${type}`).classList.add('active'); lockScroll(); }

/**
 * Закрыть модальное окно #modal-{type}.
 * Close the #modal-{type} modal.
 * @param {string} type
 */
export function closeModal(type) { document.getElementById(`modal-${type}`).classList.remove('active'); unlockScroll(); }

/**
 * Переключиться с одной модалки на другую (например, вход → регистрация).
 * Switch from one modal to another (e.g. login → register).
 */
export function switchModal(from, to) { closeModal(from); openModal(to); }

/**
 * Показать всплывающее уведомление.
 * Show a toast notification.
 * @param {string} text
 * @param {'success'|'error'} [type='success']
 */
export function showToast(text, type = 'success') {
    const toast = document.getElementById('toast');
    document.getElementById('toastText').textContent = text;
    toast.className = `toast ${type} show`;
    clearTimeout(toastHideTimer);
    toastHideTimer = setTimeout(() => toast.classList.remove('show'), 3500);
}

/**
 * Открыть/закрыть выпадающее меню пользователя.
 * Open/close the user dropdown.
 * @param {boolean} [forceClose=false] - только закрыть / close only
 */
export function toggleUserDropdown(forceClose = false) {
    const dropdown = document.getElementById('userDropdown');
    if (forceClose) dropdown.classList.remove('show'); else dropdown.classList.toggle('show');
}

/** Открыть/закрыть мобильное меню. / Toggle the mobile menu. */
export function toggleMobile() {
    document.getElementById('mobileMenu').classList.toggle('active');
    document.getElementById('hamburger').classList.toggle('active');
}

/** Закрыть мобильное меню. / Close the mobile menu. */
export function closeMobile() {
    document.getElementById('mobileMenu').classList.remove('active');
    document.getElementById('hamburger').classList.remove('active');
}

/**
 * Раскрыть вопрос FAQ (остальные сворачиваются).
 * Expand an FAQ item (others collapse).
 * @param {HTMLElement} element - заголовок вопроса / question header
 */
export function toggleFaq(element) {
    const item = element.closest('.faq-item');
    const answer = item.querySelector('.faq-answer');
    const isActive = item.classList.contains('active');
    document.querySelectorAll('.faq-item').forEach(faq => {
        faq.classList.remove('active');
        faq.querySelector('.faq-answer').style.maxHeight = null;
    });
    if (!isActive) {
        item.classList.add('active');
        answer.style.maxHeight = answer.scrollHeight + 'px';
    }
}

/**
 * Обработчик формы контактов (демо: только уведомление).
 * Contact form handler (demo: notification only).
 * @param {SubmitEvent} event
 */
export function submitContact(event) { event.preventDefault(); showToast('Сообщение отправлено!'); event.target.reset(); }

/**
 * Обработчик быстрого поиска в hero: прокрутить к каталогу.
 * Hero quick search handler: scroll to the catalogue.
 * @param {SubmitEvent} event
 */
export function quickBooking(event) {
    event.preventDefault();
    showToast('Поиск автомобилей...');
    document.getElementById('cars').scrollIntoView({ behavior: 'smooth' });
}

/**
 * Подписать элементы .fade-in внутри root на анимацию появления.
 * Subscribe .fade-in elements inside root to the appear animation.
 * @param {ParentNode} [root=document]
 */
export function observeFadeIn(root = document) {
    if (!fadeInObserver) {
        fadeInObserver = new IntersectionObserver(
            entries => entries.forEach(entry => entry.isIntersecting && entry.target.classList.add('visible')),
            { threshold: 0.1 },
        );
    }
    root.querySelectorAll('.fade-in').forEach(el => fadeInObserver.observe(el));
}

/**
 * Глобальные обработчики: клик вне меню, клик по фону модалки, Esc, прокрутка, якоря, дата.
 * Global handlers: click outside menu, modal backdrop click, Esc, scroll, anchors, date.
 */
export function initGlobalUiListeners() {
    // Закрыть меню пользователя при клике вне его. / Close the user menu on outside click.
    document.addEventListener('click', event => {
        if (!event.target.closest('.user-menu-container')) document.getElementById('userDropdown').classList.remove('show');
    });

    // Клик по затемнённому фону закрывает модалку. / Clicking the dimmed backdrop closes the modal.
    document.querySelectorAll('.modal-overlay').forEach(overlay => overlay.addEventListener('click', event => {
        if (event.target === overlay) { overlay.classList.remove('active'); unlockScroll(); }
    }));

    // Esc закрывает все открытые модалки. / Esc closes all open modals.
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            document.querySelectorAll('.modal-overlay.active').forEach(modal => modal.classList.remove('active'));
            unlockScroll();
        }
    });

    // Тень шапки и кнопка «наверх» при прокрутке. / Header shadow and "back to top" button on scroll.
    window.addEventListener('scroll', () => {
        document.getElementById('header').classList.toggle('scrolled', window.scrollY > 50);
        document.getElementById('scrollTop').classList.toggle('visible', window.scrollY > 500);
    });

    observeFadeIn();

    // Минимальная и стартовая дата в hero-форме — сегодня. / Hero form min and default date is today.
    const startDate = document.getElementById('startDate');
    if (startDate) {
        const today = new Date().toISOString().split('T')[0];
        startDate.setAttribute('min', today);
        startDate.value = today;
    }

    // Плавная прокрутка по якорным ссылкам. / Smooth scrolling for anchor links.
    document.querySelectorAll('a[href^="#"]').forEach(link => link.addEventListener('click', event => {
        event.preventDefault();
        const href = link.getAttribute('href');
        const target = href === '#' ? null : document.querySelector(href);
        if (target) target.scrollIntoView({ behavior: 'smooth' });
    }));
}
