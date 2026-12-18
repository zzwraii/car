# АвтоШер — Каршеринг в Красноярске 🚗

Веб-приложение для поминутной аренды автомобилей: каталог, карта с зонами, регистрация,
бронирование и поездка с серверным расчётом стоимости.

![Главная](docs/screenshots/home.png)

## 🚀 Технологии

- **Backend:** Python 3.10+, Flask 3, Flask-SQLAlchemy, Flask-Migrate, Pydantic 2, SQLite
- **Безопасность:** хеширование паролей `werkzeug.security`, сессия в подписанной HttpOnly-cookie
- **Frontend:** HTML5, CSS3, JavaScript ES-модули (без сборщика), Leaflet.js для карты

## 💻 Системные требования

| Компонент | Версия |
|-----------|--------|
| Python    | 3.10 или новее (проверено на 3.12) |
| pip       | 23+ |
| ОС        | Windows 10/11, macOS, Linux |
| Браузер   | современный Chrome / Edge / Firefox / Safari |
| Интернет  | нужен для тайлов карты OpenStreetMap и Leaflet с unpkg.com |

Отдельный сервер БД не нужен: SQLite-файл создаётся автоматически.

## 📦 Установка и запуск

1. Перейдите в папку проекта:
   ```bash
   cd AutoSher_krsk_ride_v4
   ```
2. Создайте виртуальное окружение:
   ```bash
   python -m venv .venv
   ```
3. Активируйте его:
   - Windows (PowerShell): `.venv\Scripts\Activate.ps1`
   - macOS / Linux: `source .venv/bin/activate`
4. Установите зависимости:
   ```bash
   pip install -r requirements.txt
   ```
5. Запустите приложение:
   ```bash
   python app.py
   ```
6. Откройте в браузере: <http://127.0.0.1:8000>

При запуске миграции применяются автоматически. При первом запуске создаются:

- `instance/autosher.db` — база SQLite; таблица `cars` заполняется из `data/cars.json`;
- `instance/secret_key` — ключ подписи сессии.

Чтобы сбросить данные, остановите сервер и удалите папку `instance/`.

### Переменные окружения (необязательно)

| Переменная     | По умолчанию                    | Назначение |
|----------------|---------------------------------|------------|
| `SECRET_KEY`   | генерируется в `instance/`      | ключ подписи cookie-сессии |
| `DATABASE_URL` | `sqlite:///instance/autosher.db` | строка подключения SQLAlchemy |
| `PORT`         | `8000`                          | порт сервера |
| `FLASK_DEBUG`  | `1`                             | `0` — выключить режим отладки |

### Изменение схемы БД

```bash
# после правки database/models.py
flask --app app db migrate -m "add new column"
# проверьте созданный файл в migrations/versions/, затем
flask --app app db upgrade
```

### Тесты

```bash
python -m unittest discover tests
```

## 🏗 Архитектура

Приложение разделено на три слоя — и на сервере, и на клиенте.

```
app.py                  точка входа, фабрика create_app()
config.py               настройки
schemas.py              Pydantic-схемы входных данных
migrations/             миграции Alembic
database/      (Data)   модели SQLAlchemy: User, Car, Booking; заполнение БД
services/      (Logic)  авторизация, автопарк, брони, поездки, расчёт стоимости, геозоны
routes/        (UI)     REST API (/api/*) и HTML-страница
data/cars.json          начальный автопарк (только для заполнения пустой БД)
data/zones.json         зоны карты
templates/index.html    разметка страницы (без встроенного JS)
static/js/
  data/        (Data)   api-client.js — все запросы к серверу
  services/    (Logic)  auth, car, booking, ride, zone, chat
  ui/          (UI)     работа с DOM: каталог, кабинет, поездка, карта, зоны, чат
  main.js               точка входа клиента
tests/test_api.py       тесты API и тарифов
```

Каталог машин хранится в одном месте — таблице `cars`. Карточки, списки выбора,
окно «Информация», маркеры карты и цены поездки берутся из `GET /api/cars`.

## 📡 REST API

Все ответы — JSON. Тело запросов POST — JSON с заголовком `Content-Type: application/json`.
Ошибки возвращаются как `{"error": "текст"}` с кодом 400/401/404/409/415.
Эндпоинты с пометкой 🔒 требуют входа (cookie сессии ставится при регистрации или входе).

### Авторизация

| Метод | Путь            | Тело                         | Ответ |
|-------|-----------------|------------------------------|-------|
| POST  | `/api/register` | `{name, email, password}`    | `201 {user}`; `409` — email занят |
| POST  | `/api/login`    | `{email, password}`          | `200 {user}`; `401` — неверная пара |
| POST  | `/api/logout`   | `{}`                         | `200 {ok: true}` |
| GET   | `/api/me`       | —                            | `{user}` или `{user: null}` |

Пароль — не короче 6 символов. В БД хранится только хеш (`generate_password_hash`).

### Автопарк и зоны

| Метод | Путь         | Ответ |
|-------|--------------|-------|
| GET   | `/api/cars`  | `{cars: [{id, name, classKey, class, pricePerMin, priceHour, priceDay, features, locations, ...}]}` |
| GET   | `/api/zones` | содержимое `data/zones.json` |

### Бронирования 🔒

| Метод | Путь            | Тело                                   | Ответ |
|-------|-----------------|----------------------------------------|-------|
| GET   | `/api/bookings` | —                                      | `{bookings: [...]}`, новые сверху |
| POST  | `/api/bookings` | `{carId, tariff, date}`                | `201 {booking}` |

`tariff`: `minute` | `hour` | `day`. `date` — формат `datetime-local`, например `2026-11-24T10:00`.
Вместо `carId` можно передать `car` — название модели.

### Поездки 🔒

| Метод | Путь                 | Тело            | Ответ |
|-------|----------------------|-----------------|-------|
| GET   | `/api/rides/active`  | —               | `{ride}` или `{ride: null}` |
| POST  | `/api/rides/start`   | `{bookingId}`   | `{ride}`; `409` — уже есть активная поездка |
| POST  | `/api/rides/finish`  | `{bookingId?, lat, lng}` | `{ride}` с полями `durationMinutes` и `total`; `400` — здесь завершать нельзя |

Время начала и окончания ставит сервер. Стоимость тоже считает сервер:

- `minute` — каждая начатая минута × цена за минуту (минимум 1 минута);
- `hour` — цена пакета «2 часа»; минуты сверх 120 — по поминутной цене;
- `day` — цена пакета «Сутки»; минуты сверх 1440 — по поминутной цене.

Пример:

```bash
curl -c jar -H "Content-Type: application/json" -d '{"name":"Иван","email":"ivan@example.com","password":"secret12"}' http://127.0.0.1:8000/api/register
curl -b jar -H "Content-Type: application/json" -d '{"carId":1,"tariff":"minute","date":"2026-11-24T10:00"}' http://127.0.0.1:8000/api/bookings
curl -b jar -H "Content-Type: application/json" -d '{"bookingId":1}' http://127.0.0.1:8000/api/rides/start
curl -b jar -H "Content-Type: application/json" -d '{"lat":56.0118,"lng":92.895}' http://127.0.0.1:8000/api/rides/finish
```

## 🖼 Скриншоты

| Каталог | Карта и зоны |
|---------|--------------|
| ![Каталог](docs/screenshots/cars.png) | ![Карта](docs/screenshots/map.png) |

![Информация об автомобиле](docs/screenshots/car-info.png)

## 🗺 Зоны на карте

Раздел «Зоны и парковки» загружает `/api/zones` из `data/zones.json`.

- Синяя пунктирная граница — территория поездок.
- Метки «С» — семь демонстрационных пунктов возврата для забора сотрудниками, по одному в каждом районе.
- Красные полигоны — запрет движения и завершения; имеют приоритет над пунктами возврата.
- Метки P — примеры бесплатных парковок, без мониторинга свободных мест.

Завершить аренду сервер разрешает только в пункте возврата: координаты машины передаются в
`POST /api/rides/finish`. Телематики у демо нет, поэтому на экране поездки можно выбрать GPS устройства
или демонстрационный пункт.

Нажмите на карту или выберите место во вкладке «Проверить». Вне обозначенных секторов возврата
завершение не разрешается при проверке точки на карте; вне внешней границы запрещена и поездка.
Границы включаются в соответствующую зону. Проверка относится к выбранной точке и не использует GPS автомобиля.

Координаты и условия в текущем наборе демонстрационные: перед реальным использованием нужны
подтверждённые границы и условия оператора. Правила проверки — в `services/zone_service.py` (сервер, решающая проверка) и
`static/js/services/zone-service.js` (подсказка на карте),
отрисовка слоёв — в `static/js/ui/zones-ui.js`.

## 📝 История изменений

См. [CHANGES.md](CHANGES.md).
