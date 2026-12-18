"""
Слой логики (Services): старт и завершение поездки, расчёт стоимости.
Logic layer: ride start and finish, cost calculation.

Время начала и конца фиксирует только сервер, поэтому клиент не может «подкрутить» стоимость.
Start and end times are recorded by the server only, so the client cannot tamper with the cost.
"""
import math

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import aliased

from database import db, Booking
from database.models import utc_now
from .booking_service import get_user_booking
from .errors import ServiceError
from .zone_service import validate_finish_location

# Сколько минут включено в пакетные тарифы. / Minutes included in package tariffs.
PACKAGE_MINUTES = {
    'hour': 120,    # «Пакет 2 часа» / "2 hours" package
    'day': 24 * 60,  # «Сутки» / "Day" package
}


def billed_minutes(seconds):
    """
    Оплачиваемые минуты: каждая начатая минута, минимум одна.
    Billed minutes: every started minute counts, at least one.
    """
    return max(1, math.ceil(max(0, seconds) / 60))


def calculate_cost(car, tariff, minutes):
    """
    Рассчитать стоимость поездки в рублях.
    Calculate the ride cost in RUB.

    minute — минуты × цена за минуту.
    hour/day — цена пакета, а минуты сверх пакета — по поминутной цене.
    minute — minutes × per-minute price.
    hour/day — package price, minutes beyond the package at the per-minute price.

    :param car: Car
    :param tariff: 'minute' | 'hour' | 'day'
    :param minutes: оплачиваемые минуты / billed minutes
    :return: стоимость, ₽ (int) / cost, RUB (int)
    """
    if tariff == 'hour':
        return car.price_hour + max(0, minutes - PACKAGE_MINUTES['hour']) * car.price_per_min
    if tariff == 'day':
        return car.price_day + max(0, minutes - PACKAGE_MINUTES['day']) * car.price_per_min
    return minutes * car.price_per_min


def get_active_ride(user):
    """
    Текущая активная поездка пользователя (или None).
    The user's current active ride (or None).
    """
    return Booking.query.filter_by(user_id=user.id, status=Booking.STATUS_ACTIVE).first()


def ride_snapshot(booking):
    """
    Состояние поездки для API: бронь + прошедшее время + текущая стоимость по серверным часам.
    Ride state for the API: booking + elapsed time + current cost by the server clock.
    """
    end = booking.finished_at or utc_now()
    elapsed_seconds = int((end - booking.started_at).total_seconds()) if booking.started_at else 0
    minutes = billed_minutes(elapsed_seconds)
    data = booking.to_dict()
    data.update({
        'elapsedSeconds': elapsed_seconds,
        'currentMinutes': minutes,
        'currentCost': booking.total_cost if booking.total_cost is not None
        else calculate_cost(booking.car, booking.tariff, minutes),
    })
    return data


def start_ride(user, booking_id):
    """
    Начать поездку по подтверждённой брони; время старта ставит сервер.
    Start a ride for a confirmed booking; the server sets the start time.

    Защита от гонки: один UPDATE с условием «у пользователя нет активной поездки»
    плюс уникальный индекс uq_bookings_one_active_per_user в самой БД.
    Race protection: a single UPDATE conditioned on "the user has no active ride"
    plus the uq_bookings_one_active_per_user unique index in the DB itself.

    :raises ServiceError: 409, если уже есть активная поездка или бронь не в статусе confirmed
                          409 if a ride is already active or the booking is not confirmed
    """
    booking = get_user_booking(user, booking_id)
    other = aliased(Booking)
    has_active = db.session.query(other.id).filter(
        other.user_id == user.id, other.status == Booking.STATUS_ACTIVE,
    ).exists()
    try:
        updated = Booking.query.filter(
            Booking.id == booking.id,
            Booking.user_id == user.id,
            Booking.status == Booking.STATUS_CONFIRMED,
            ~has_active,
        ).update(
            {'status': Booking.STATUS_ACTIVE, 'started_at': utc_now()},
            synchronize_session=False,
        )
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        updated = 0
    if updated:
        return booking

    # Обновить не удалось — выяснить почему. / The update did not happen — find out why.
    active = get_active_ride(user)
    if active and active.id == booking.id:
        return booking  # повторный запрос / repeated request
    if active:
        raise ServiceError('У вас уже есть активная поездка', status=409)
    raise ServiceError('Эту поездку нельзя начать', status=409)


def finish_ride(user, lat, lng, zones, booking_id=None):
    """
    Проверить место и завершить поездку: время конца, длительность, итоговая стоимость.
    Check the location and finish the ride: end time, duration, final cost.

    Если booking_id не передан — завершается текущая активная поездка.
    If booking_id is omitted, the current active ride is finished.

    :raises ServiceError: 404/409, если активной поездки нет; 400, если место не разрешено
                          404/409 if there is no active ride; 400 if the location is not allowed
    """
    booking = get_user_booking(user, booking_id) if booking_id is not None else get_active_ride(user)
    if booking is None:
        raise ServiceError('Активной поездки нет', status=404)
    if booking.status != Booking.STATUS_ACTIVE:
        raise ServiceError('Поездка не активна', status=409)
    validate_finish_location(lat, lng, zones)

    finished_at = utc_now()
    minutes = billed_minutes((finished_at - booking.started_at).total_seconds())
    # Атомарно: два параллельных «Завершить» не пересчитают итог дважды.
    # Atomic: two parallel "finish" requests cannot recalculate the total twice.
    updated = Booking.query.filter(
        Booking.id == booking.id, Booking.status == Booking.STATUS_ACTIVE,
    ).update({
        'status': Booking.STATUS_COMPLETED,
        'finished_at': finished_at,
        'duration_minutes': minutes,
        'total_cost': calculate_cost(booking.car, booking.tariff, minutes),
    }, synchronize_session=False)
    db.session.commit()
    if not updated:
        raise ServiceError('Поездка не активна', status=409)
    return booking
