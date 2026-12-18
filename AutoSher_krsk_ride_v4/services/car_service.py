"""
Слой логики (Services): работа с автопарком.
Logic layer: fleet operations.
"""
from database import db, Car
from .errors import ServiceError

# Порядок классов при выводе каталога. / Class order when listing the catalogue.
CLASS_ORDER = ['economy', 'comfort', 'business', 'premium']


def list_cars():
    """
    Вернуть все машины, отсортированные по классу и цене.
    Return all cars sorted by class and price.
    """
    cars = Car.query.all()
    return sorted(cars, key=lambda car: (
        CLASS_ORDER.index(car.class_key) if car.class_key in CLASS_ORDER else len(CLASS_ORDER),
        car.price_per_min,
        car.id,
    ))


def get_car(car_id=None, name=None):
    """
    Найти машину по id или по названию модели.
    Find a car by id or by model name.

    :raises ServiceError: 404, если машина не найдена / 404 if the car is not found
    """
    car = None
    if car_id is not None:
        try:
            car = db.session.get(Car, int(car_id))
        except (TypeError, ValueError):
            car = None
    elif name:
        car = Car.query.filter_by(name=name).first()
    if car is None:
        raise ServiceError('Автомобиль не найден', status=404)
    return car
