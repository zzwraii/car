"""
Слой логики (Services): бронирования.
Logic layer: bookings.
"""
from database import db, Booking
from .car_service import get_car
from .errors import ServiceError

# Допустимые тарифы и их названия. / Allowed tariffs and their names.
TARIFFS = {
    'minute': 'Поминутный',
    'hour': 'Пакет 2 часа',
    'day': 'Суточный',
}


def create_booking(user, car_id=None, car_name=None, tariff='minute', planned_start=None):
    """
    Создать подтверждённое бронирование для пользователя.
    Create a confirmed booking for the user.

    Машину можно указать по id или по названию. / The car can be given by id or name.

    :raises ServiceError: при неверном тарифе или машине / on invalid tariff or car
    :return: созданный Booking / the created Booking
    """
    if tariff not in TARIFFS:
        raise ServiceError('Неизвестный тариф')
    car = get_car(car_id=car_id, name=car_name)
    booking = Booking(
        user_id=user.id,
        car_id=car.id,
        tariff=tariff,
        planned_start=planned_start,
        status=Booking.STATUS_CONFIRMED,
    )
    db.session.add(booking)
    db.session.commit()
    return booking


def list_user_bookings(user):
    """
    Все брони пользователя, новые сверху.
    All bookings of the user, newest first.
    """
    return user.bookings.order_by(Booking.id.desc()).all()


def get_user_booking(user, booking_id):
    """
    Найти бронь пользователя по id; чужие брони недоступны.
    Find the user's booking by id; other users' bookings are not accessible.

    :raises ServiceError: 404, если не найдена / 404 if not found
    """
    booking = Booking.query.filter_by(id=booking_id, user_id=user.id).first()
    if booking is None:
        raise ServiceError('Бронирование не найдено', status=404)
    return booking
