"""
Схемы входных данных API (Pydantic v2): разбор и проверка тел запросов.
API input schemas (Pydantic v2): request body parsing and validation.
"""
from datetime import datetime
from typing import Annotated, Literal, Optional

from pydantic import BaseModel, BeforeValidator, EmailStr, Field, StringConstraints, ValidationError

from services.errors import ServiceError

# Минимальная длина пароля. / Minimum password length.
MIN_PASSWORD_LENGTH = 6

# Строка без пробелов по краям. / Trimmed string.
Trimmed = Annotated[str, StringConstraints(strip_whitespace=True)]


def _parse_iso_date(value):
    """
    Только ISO-строки из <input type="datetime-local"> (числа-таймстемпы не принимаются).
    ISO strings from <input type="datetime-local"> only (numeric timestamps are rejected).
    """
    if not isinstance(value, str):
        raise ValueError('expected an ISO 8601 string')
    return datetime.fromisoformat(value.strip())


class RegisterSchema(BaseModel):
    """Тело POST /api/register. / POST /api/register body."""
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    email: EmailStr
    password: str = Field(min_length=MIN_PASSWORD_LENGTH)


class LoginSchema(BaseModel):
    """
    Тело POST /api/login. Формат email здесь не проверяется, чтобы не отрезать
    уже зарегистрированных пользователей; неверная пара даёт 401.
    POST /api/login body. The email format is not checked so that existing users
    are not locked out; a wrong pair gives 401.
    """
    email: Trimmed = ''
    password: str = ''


class BookingSchema(BaseModel):
    """Тело POST /api/bookings. / POST /api/bookings body."""
    carId: Optional[int] = None
    car: Optional[str] = None
    tariff: Literal['minute', 'hour', 'day'] = 'minute'
    date: Annotated[datetime, BeforeValidator(_parse_iso_date)]


class StartRideSchema(BaseModel):
    """Тело POST /api/rides/start. / POST /api/rides/start body."""
    bookingId: int


class FinishRideSchema(BaseModel):
    """Тело POST /api/rides/finish. / POST /api/rides/finish body."""
    bookingId: Optional[int] = None
    lat: float = Field(strict=True, ge=-90, le=90, allow_inf_nan=False)
    lng: float = Field(strict=True, ge=-180, le=180, allow_inf_nan=False)


# Поле → (сообщение пользователю, HTTP-код). / Field → (user message, HTTP status).
FIELD_ERRORS = {
    'name': ('Укажите имя (не длиннее 120 символов)', 400),
    'email': ('Некорректный email', 400),
    'password': (f'Пароль должен быть не короче {MIN_PASSWORD_LENGTH} символов', 400),
    'carId': ('Автомобиль не найден', 404),
    'car': ('Автомобиль не найден', 404),
    'tariff': ('Неизвестный тариф', 400),
    'date': ('Укажите корректную дату начала', 400),
    'bookingId': ('Бронирование не найдено', 404),
    'lat': ('Не переданы корректные координаты автомобиля', 400),
    'lng': ('Не переданы корректные координаты автомобиля', 400),
}


def parse(schema, data):
    """
    Проверить тело запроса по схеме.
    Validate a request body against a schema.

    :raises ServiceError: с русским сообщением по первому неверному полю
                          with a Russian message for the first invalid field
    """
    try:
        return schema.model_validate(data)
    except ValidationError as error:
        location = error.errors()[0]['loc']
        field = location[0] if location else None
        message, status = FIELD_ERRORS.get(field, ('Некорректные данные запроса', 400))
        raise ServiceError(message, status=status)
