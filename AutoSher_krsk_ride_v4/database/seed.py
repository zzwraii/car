"""
Слой данных (Data): миграции схемы и начальное заполнение автопарка.
Data layer: schema migrations and initial fleet seeding.

data/cars.json — только источник для первого заполнения. После этого единым источником
правды о машинах является таблица cars (её отдаёт GET /api/cars).
data/cars.json is only the source for the first fill. After that the single source
of truth about cars is the cars table (served by GET /api/cars).
"""
import json

from flask_migrate import stamp, upgrade
from sqlalchemy import inspect

from .models import db, Car

# Ревизия, соответствующая схеме, которую раньше создавал db.create_all().
# Revision matching the schema previously created by db.create_all().
BASELINE_REVISION = '0001'


def seed_cars(seed_path):
    """
    Заполнить таблицу cars из JSON-файла, если она пуста.
    Fill the cars table from a JSON file if it is empty.

    :param seed_path: путь к data/cars.json / path to data/cars.json
    :return: число добавленных машин / number of cars added
    """
    # Только id: так `flask db migrate` работает, даже когда в модели уже есть новая колонка.
    # Only the id: this keeps `flask db migrate` working when the model already has a new column.
    if db.session.query(Car.id).first() is not None:
        return 0
    with open(seed_path, 'r', encoding='utf-8') as seed_file:
        payload = json.load(seed_file)
    for item in payload['cars']:
        db.session.add(Car(
            name=item['name'],
            class_key=item['classKey'],
            class_label=item['class'],
            badge_class=item['badgeClass'],
            badge_label=item['badgeLabel'],
            card_badge_class=item.get('cardBadgeClass', item['classKey']),
            emoji=item['emoji'],
            image=item['image'],
            year=item.get('year'),
            engine=item.get('engine'),
            transmission=item.get('transmission'),
            short_transmission=item.get('shortTransmission'),
            fuel=item.get('fuel'),
            short_fuel=item.get('shortFuel'),
            seats=item.get('seats', 5),
            consumption=item.get('consumption'),
            trunk=item.get('trunk'),
            acceleration=item.get('acceleration'),
            price_per_min=item['pricePerMin'],
            price_hour=item['priceHour'],
            price_day=item['priceDay'],
            features=item.get('features', []),
            locations=item.get('locations', []),
        ))
    db.session.commit()
    return len(payload['cars'])


def init_database(app):
    """
    Применить миграции и засеять автопарк.
    Apply migrations and seed the fleet.

    База, созданная старой версией (без таблицы alembic_version), помечается
    базовой ревизией, поэтому данные сохраняются.
    A DB created by the old version (no alembic_version table) is stamped with
    the baseline revision, so its data is kept.

    :param app: экземпляр Flask / Flask instance
    """
    with app.app_context():
        tables = set(inspect(db.engine).get_table_names())
        if 'users' in tables and 'alembic_version' not in tables:
            stamp(revision=BASELINE_REVISION)
        upgrade()
        seed_cars(app.config['CARS_SEED_FILE'])
