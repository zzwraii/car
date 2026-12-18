"""
Слой данных (Data): ORM-модели SQLAlchemy.
Data layer: SQLAlchemy ORM models.

Таблицы / Tables:
    User    — пользователи / users
    Car     — автопарк (модели автомобилей и их точки на карте) / fleet (car models and map points)
    Booking — бронирования и поездки / bookings and rides
"""
from datetime import datetime, timezone

from flask_sqlalchemy import SQLAlchemy

# Единый объект доступа к БД, подключается к приложению в app.create_app().
# Single DB access object, bound to the app in app.create_app().
db = SQLAlchemy()


def utc_now():
    """
    Текущее время в UTC без tzinfo (SQLite не хранит часовой пояс).
    Current UTC time without tzinfo (SQLite does not store time zones).
    """
    return datetime.now(timezone.utc).replace(tzinfo=None)


def to_iso_utc(value):
    """
    Преобразовать naive-UTC datetime в строку ISO 8601 с суффиксом 'Z' (или None).
    Convert a naive-UTC datetime to an ISO 8601 string with a 'Z' suffix (or None).
    """
    return value.isoformat() + 'Z' if value else None


class User(db.Model):
    """
    Пользователь сервиса.
    Service user.
    """
    __tablename__ = 'users'

    # Первичный ключ. / Primary key.
    id = db.Column(db.Integer, primary_key=True)
    # Полное имя пользователя. / User's full name.
    name = db.Column(db.String(120), nullable=False)
    # Email (логин), уникален, хранится в нижнем регистре. / Email (login), unique, stored lower-case.
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    # Хеш пароля werkzeug (сам пароль не хранится). / Werkzeug password hash (raw password is never stored).
    password_hash = db.Column(db.String(255), nullable=False)
    # Дата регистрации (UTC). / Registration date (UTC).
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    # Все бронирования пользователя. / All bookings of the user.
    bookings = db.relationship('Booking', back_populates='user', lazy='dynamic')

    def to_dict(self):
        """
        Публичное представление пользователя для API (без хеша пароля).
        Public API representation of the user (without the password hash).
        """
        return {
            'id': self.id,
            'name': self.name,
            'email': self.email,
            'createdAt': to_iso_utc(self.created_at),
        }


class Car(db.Model):
    """
    Модель автомобиля в автопарке: характеристики, тарифы и точки стоянки на карте.
    Car model in the fleet: specs, tariffs and parking points on the map.
    """
    __tablename__ = 'cars'

    # Первичный ключ. / Primary key.
    id = db.Column(db.Integer, primary_key=True)
    # Название модели (уникально), например «Kia Rio». / Model name (unique), e.g. "Kia Rio".
    name = db.Column(db.String(120), unique=True, nullable=False)
    # Ключ класса для фильтров и маркеров: economy/comfort/business/premium.
    # Class key for filters and markers: economy/comfort/business/premium.
    class_key = db.Column(db.String(20), nullable=False, index=True)
    # Полное название класса, например «Эконом-класс». / Full class label, e.g. "Эконом-класс".
    class_label = db.Column(db.String(60), nullable=False)
    # CSS-класс бейджа в модальном окне. / Badge CSS class in the info modal.
    badge_class = db.Column(db.String(40), nullable=False)
    # Короткий текст бейджа на карточке. / Short badge text on the card.
    badge_label = db.Column(db.String(40), nullable=False)
    # CSS-класс бейджа на карточке (economy/popular/premium). / Card badge CSS class (economy/popular/premium).
    card_badge_class = db.Column(db.String(40), nullable=False, default='economy')
    # Эмодзи для карточек и поездки. / Emoji for cards and the ride screen.
    emoji = db.Column(db.String(8), nullable=False, default='🚗')
    # Имя файла картинки в static/img/cars/. / Image file name in static/img/cars/.
    image = db.Column(db.String(120), nullable=False)
    # Год выпуска. / Model year.
    year = db.Column(db.Integer)
    # Двигатель. / Engine.
    engine = db.Column(db.String(80))
    # Полное описание коробки передач. / Full transmission description.
    transmission = db.Column(db.String(80))
    # Короткое описание коробки для карточки. / Short transmission label for the card.
    short_transmission = db.Column(db.String(20))
    # Полное описание топлива. / Full fuel description.
    fuel = db.Column(db.String(60))
    # Короткое описание топлива для карточки. / Short fuel label for the card.
    short_fuel = db.Column(db.String(20))
    # Число мест. / Number of seats.
    seats = db.Column(db.Integer, default=5)
    # Расход топлива. / Fuel consumption.
    consumption = db.Column(db.String(40))
    # Объём багажника. / Trunk volume.
    trunk = db.Column(db.String(40))
    # Разгон 0-100. / 0-100 acceleration.
    acceleration = db.Column(db.String(40))
    # Цена за минуту, ₽ (целое). / Price per minute, RUB (integer).
    price_per_min = db.Column(db.Integer, nullable=False)
    # Цена пакета «2 часа», ₽. / "2 hours" package price, RUB.
    price_hour = db.Column(db.Integer, nullable=False)
    # Цена пакета «Сутки», ₽. / "Day" package price, RUB.
    price_day = db.Column(db.Integer, nullable=False)
    # Список опций оснащения (JSON-массив строк). / List of equipment options (JSON array of strings).
    features = db.Column(db.JSON, nullable=False, default=list)
    # Точки стоянки на карте: [[lat, lng], ...]. / Parking points on the map: [[lat, lng], ...].
    locations = db.Column(db.JSON, nullable=False, default=list)

    def to_dict(self):
        """
        Представление автомобиля для API в camelCase (как ожидает фронтенд).
        API representation of the car in camelCase (as the frontend expects).
        """
        return {
            'id': self.id,
            'name': self.name,
            'classKey': self.class_key,
            'class': self.class_label,
            'badgeClass': self.badge_class,
            'badgeLabel': self.badge_label,
            'cardBadgeClass': self.card_badge_class,
            'emoji': self.emoji,
            'image': '/static/img/cars/' + self.image,
            'year': self.year,
            'engine': self.engine,
            'transmission': self.transmission,
            'shortTransmission': self.short_transmission,
            'fuel': self.fuel,
            'shortFuel': self.short_fuel,
            'seats': self.seats,
            'consumption': self.consumption,
            'trunk': self.trunk,
            'acceleration': self.acceleration,
            'pricePerMin': self.price_per_min,
            'priceHour': self.price_hour,
            'priceDay': self.price_day,
            'features': list(self.features or []),
            'locations': [{'lat': lat, 'lng': lng} for lat, lng in (self.locations or [])],
        }


class Booking(db.Model):
    """
    Бронирование автомобиля; после старта становится поездкой.
    Car booking; becomes a ride once started.

    Статусы / Statuses: confirmed → active → completed.
    """
    __tablename__ = 'bookings'
    # Не более одной активной поездки на пользователя — гарантирует сама БД.
    # At most one active ride per user — guaranteed by the DB itself.
    __table_args__ = (
        db.Index(
            'uq_bookings_one_active_per_user', 'user_id', unique=True,
            sqlite_where=db.text("status = 'active'"),
            postgresql_where=db.text("status = 'active'"),
        ),
    )

    # Допустимые статусы бронирования. / Allowed booking statuses.
    STATUS_CONFIRMED = 'confirmed'
    STATUS_ACTIVE = 'active'
    STATUS_COMPLETED = 'completed'

    # Первичный ключ (показывается пользователю как номер брони). / Primary key (shown to the user as booking number).
    id = db.Column(db.Integer, primary_key=True)
    # Владелец брони. / Booking owner.
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False, index=True)
    # Забронированный автомобиль. / Booked car.
    car_id = db.Column(db.Integer, db.ForeignKey('cars.id'), nullable=False)
    # Тариф: minute / hour / day. / Tariff: minute / hour / day.
    tariff = db.Column(db.String(20), nullable=False)
    # Запланированная дата начала (как ввёл пользователь, локальное время). / Planned start (as entered, local time).
    planned_start = db.Column(db.DateTime, nullable=False)
    # Текущий статус. / Current status.
    status = db.Column(db.String(20), nullable=False, default=STATUS_CONFIRMED, index=True)
    # Дата создания брони (UTC). / Booking creation time (UTC).
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    # Фактическое начало поездки (UTC, фиксирует сервер). / Actual ride start (UTC, set by the server).
    started_at = db.Column(db.DateTime)
    # Фактическое окончание поездки (UTC, фиксирует сервер). / Actual ride end (UTC, set by the server).
    finished_at = db.Column(db.DateTime)
    # Оплачиваемая длительность, минуты. / Billed duration, minutes.
    duration_minutes = db.Column(db.Integer)
    # Итоговая стоимость, ₽ (считает сервер). / Final cost, RUB (calculated by the server).
    total_cost = db.Column(db.Integer)

    # Связи с пользователем и автомобилем. / Relations to user and car.
    user = db.relationship('User', back_populates='bookings')
    car = db.relationship('Car')

    def to_dict(self):
        """
        Представление брони для API.
        API representation of the booking.
        """
        return {
            'id': self.id,
            'carId': self.car_id,
            'car': self.car.name if self.car else None,
            'tariff': self.tariff,
            'date': self.planned_start.isoformat() if self.planned_start else None,
            'status': self.status,
            'createdAt': to_iso_utc(self.created_at),
            'startedAt': to_iso_utc(self.started_at),
            'finishedAt': to_iso_utc(self.finished_at),
            'durationMinutes': self.duration_minutes,
            'total': self.total_cost,
        }
