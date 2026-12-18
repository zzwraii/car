# Что изменено (рефакторинг v5)

## 1. Комментарии и docstrings (RU + EN)
Каждый новый Python- и JS-файл начинается с описания на двух языках. Двуязычные комментарии
есть у каждой переменной, функции, класса, его свойств и методов. Python использует docstrings,
JavaScript — JSDoc.

## 2. Три слоя
**Сервер**
- `database/models.py`, `database/seed.py` — Data: модели User, Car, Booking и заполнение БД.
- `services/*.py` — Logic: `auth_service`, `car_service`, `booking_service`, `ride_service`, `errors`.
- `routes/api.py`, `routes/pages.py` — Presentation: HTTP и JSON.
- `app.py` теперь только фабрика `create_app()`; настройки вынесены в `config.py`.

**Клиент**
- `static/js/data/api-client.js` — Data: все `fetch` к API.
- `static/js/services/*.js` — Logic: состояние и правила (авторизация, каталог, брони, поездка, зоны, бот).
- `static/js/ui/*.js` — Presentation: работа с DOM.
- `static/js/main.js` — точка входа.

## 3. JavaScript вынесен из index.html
- Удалены два встроенных `<script>`: около 350 строк приложения и 80 строк чата.
- Вместо них подключаются файлы из `static/js/`. Последним подключается `main.js`.
- Старый `static/js/main.js` был неполной копией с заглушкой `// ... [ОСТАЛЬНЫЕ ФУНКЦИИ] ...`. Он заменён.
- `static/js/zones.js` разделён на `services/zone-service.js` (геометрия и правила) и `ui/zones-ui.js` (карта).
- Обработчик кнопки «Поддержка» в шапке стал функцией `toggleChat()`.

## 4. Убрано дублирование каталога машин
Раньше каталог хранился в 7 местах:
1. `data/cars.json`;
2. `carData` в index.html;
3. `ridePrices` в `finishRide/updateRideTimer`;
4. `prices` внутри `openInfoModal`;
5. `carLocations` для карты;
6. 11 статичных карточек в HTML;
7. два `<select>` с ценами.

Теперь источник один — таблица `cars`. Её отдаёт `GET /api/cars`. Её начальные данные — `data/cars.json`:
все поля и координаты стоянок в одной записи на модель. Карточки, списки, окно «Информация»,
маркеры и попапы карты рендерятся из этих данных.

## 5. Бизнес-логика на сервере
- SQLite + Flask-SQLAlchemy. Файл БД: `instance/autosher.db`.
- Таблицы `users`, `cars`, `bookings`.
- `POST /api/register` и `POST /api/login`: пароли хешируются `werkzeug.security`.
  Раньше пароли лежали открытым текстом в localStorage.
- `GET /api/cars`, `POST /api/bookings`, `POST /api/rides/start`, `POST /api/rides/finish`.
- Служебные эндпоинты для работы UI: `GET /api/me`, `POST /api/logout`, `GET /api/bookings`, `GET /api/rides/active`.
- Время начала и конца поездки фиксирует сервер. Сервер считает и стоимость.
  Пакеты «2 часа» и «Сутки» теперь учитываются. Раньше любой тариф считался поминутно.
- Удалён маршрут `/data/<path>`. Он отдавал сырые JSON-файлы и больше не нужен.

## 6. requirements.txt
- Файл был в UTF-16 LE с BOM. Теперь он в UTF-8 без BOM.
- Удалён неиспользуемый `pillow`. Удалены транзитивные пакеты: `blinker`, `click`, `colorama`, `itsdangerous`, `Jinja2`, `MarkupSafe`.
- Добавлены `Flask-SQLAlchemy` и `SQLAlchemy`.

## 7. README.md
Добавлены системные требования, пошаговый запуск, описание API, архитектура и скриншоты из `docs/screenshots/`.

## 8. Прочие исправления
- `handleQuickReply` объявлялась дважды. Осталось одно объявление.
- `filterCars` использовала устаревший глобальный `event`. Теперь кнопка передаётся аргументом.
- Названия машин и тексты экранируются (`escapeHtml`) перед вставкой в HTML.
- Кнопки карточек и попапов используют `data-car-action` и делегирование вместо `onclick="openBooking('...')"`.
- На время запроса кнопка отправки формы блокируется. Это защищает от двойной брони.
- `.gitignore`: добавлена папка `instance/`.
- Добавлены тесты `tests/test_api.py`: 5 тестов на API и тарифы.
