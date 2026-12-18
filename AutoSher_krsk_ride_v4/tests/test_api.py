"""
Базовые тесты REST API и расчёта стоимости (stdlib unittest, БД в памяти).
Basic tests for the REST API and cost calculation (stdlib unittest, in-memory DB).

Запуск / Run:  python -m unittest discover tests
"""
import os
import sys
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

from sqlalchemy.exc import IntegrityError

# Корень проекта в sys.path, чтобы импортировать app/config. / Project root on sys.path to import app/config.
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app  # noqa: E402
from config import Config  # noqa: E402
from database import db, Booking  # noqa: E402
from services.ride_service import calculate_cost  # noqa: E402


# Центр демонстрационного пункта возврата. / Centre of a demo collection point.
RETURN_POINT = {'lat': 56.0118, 'lng': 92.895}


class TestConfig(Config):
    """
    Настройки для тестов: SQLite в памяти.
    Test settings: in-memory SQLite.
    """
    TESTING = True
    SQLALCHEMY_DATABASE_URI = 'sqlite://'


class ApiTestCase(unittest.TestCase):
    """
    Сквозной сценарий: регистрация → бронь → поездка → итог.
    End-to-end scenario: sign-up → booking → ride → total.
    """

    def setUp(self):
        """Создать приложение и тестовый клиент. / Create the app and a test client."""
        self.app = create_app(TestConfig)
        self.client = self.app.test_client()

    def register(self, email='user@example.com', password='secret12'):
        """Зарегистрировать тестового пользователя. / Register a test user."""
        return self.client.post('/api/register', json={'name': 'Тест', 'email': email, 'password': password})

    def test_cars_come_from_db(self):
        """GET /api/cars отдаёт 11 моделей из БД. / GET /api/cars returns 11 models from the DB."""
        cars = self.client.get('/api/cars').get_json()['cars']
        self.assertEqual(len(cars), 11)
        self.assertEqual(sum(len(car['locations']) for car in cars), 15)

    def test_password_is_hashed_and_login_checks_it(self):
        """Пароль хранится хешем; неверный пароль → 401. / Password is stored hashed; wrong password → 401."""
        self.assertEqual(self.register().status_code, 201)
        self.assertEqual(self.register().status_code, 409)
        with self.app.app_context():
            from database import User
            stored = User.query.first().password_hash
        self.assertNotIn('secret12', stored)
        self.assertEqual(self.client.post('/api/login', json={'email': 'user@example.com', 'password': 'wrong1'}).status_code, 401)
        self.assertEqual(self.client.post('/api/login', json={'email': 'USER@example.com', 'password': 'secret12'}).status_code, 200)

    def test_booking_requires_login(self):
        """Бронь без входа → 401. / Booking without login → 401."""
        response = self.client.post('/api/bookings', json={'carId': 1, 'tariff': 'minute', 'date': '2026-11-24T10:00'})
        self.assertEqual(response.status_code, 401)

    def test_ride_flow_server_side_cost(self):
        """Сервер считает стоимость по своим часам. / The server computes the cost by its own clock."""
        self.register()
        booking = self.client.post('/api/bookings', json={'carId': 1, 'tariff': 'minute', 'date': '2026-11-24T10:00'}).get_json()['booking']
        self.assertEqual(self.client.post('/api/rides/start', json={'bookingId': booking['id']}).status_code, 200)
        # Сдвинуть старт на 10 мин 30 с назад → оплачиваются 11 минут. / Move start 10 min 30 s back → 11 minutes billed.
        with self.app.app_context():
            row = db.session.get(Booking, booking['id'])
            row.started_at -= timedelta(minutes=10, seconds=30)
            db.session.commit()
        ride = self.client.post('/api/rides/finish', json=RETURN_POINT).get_json()['ride']
        self.assertEqual(ride['status'], 'completed')
        self.assertEqual(ride['durationMinutes'], 11)
        self.assertEqual(ride['total'], 11 * 8)
        self.assertEqual(self.client.post('/api/rides/finish', json=RETURN_POINT).status_code, 404)


class EdgeCaseTestCase(unittest.TestCase):
    """
    Ошибки пользователя и попытки обойти правила.
    User mistakes and attempts to bypass the rules.
    """

    setUp = ApiTestCase.setUp
    register = ApiTestCase.register

    def book(self, car_id=1, tariff='minute', client=None):
        """Создать бронь. / Create a booking."""
        return (client or self.client).post(
            '/api/bookings', json={'carId': car_id, 'tariff': tariff, 'date': '2026-11-24T10:00'})

    def start(self, booking_id):
        """Начать поездку. / Start a ride."""
        return self.client.post('/api/rides/start', json={'bookingId': booking_id})

    def booked_ride(self):
        """Зарегистрироваться, забронировать и начать. / Sign up, book and start."""
        self.register()
        booking_id = self.book().get_json()['booking']['id']
        self.assertEqual(self.start(booking_id).status_code, 200)
        return booking_id

    def test_cannot_start_two_rides_simultaneously(self):
        """Вторая поездка → 409. / A second ride → 409."""
        first = self.booked_ride()
        second = self.book(car_id=2).get_json()['booking']['id']
        self.assertEqual(self.start(second).status_code, 409)
        self.assertEqual(self.start(first).status_code, 200)  # повтор безопасен / repeat is safe

    def test_database_rejects_second_active_ride(self):
        """Сама БД не даёт двух активных поездок. / The DB itself rejects two active rides."""
        self.booked_ride()
        second = self.book(car_id=2).get_json()['booking']['id']
        with self.app.app_context():
            db.session.get(Booking, second).status = Booking.STATUS_ACTIVE
            with self.assertRaises(IntegrityError):
                db.session.commit()

    def test_invalid_tariff_name(self):
        """tariff="unlimited" → 400. / tariff="unlimited" → 400."""
        self.register()
        self.assertEqual(self.book(tariff='unlimited').status_code, 400)

    def test_user_cannot_finish_other_user_ride(self):
        """Чужая поездка → 404. / Another user's ride → 404."""
        booking_id = self.booked_ride()
        stranger = self.app.test_client()
        stranger.post('/api/register', json={'name': 'Другой', 'email': 'other@example.com', 'password': 'secret12'})
        response = stranger.post('/api/rides/finish', json={'bookingId': booking_id, **RETURN_POINT})
        self.assertEqual(response.status_code, 404)

    def test_finish_only_at_collection_point(self):
        """Вне пункта возврата, в запретной зоне и без координат → 400. / Bad location → 400."""
        self.booked_ride()
        bad_bodies = [
            {},
            {'lat': '56.0118', 'lng': '92.895'},
            {'lat': 999, 'lng': 92.895},
            {'lat': 56.0184, 'lng': 92.8672},  # обычная улица / ordinary street
            {'lat': 55.93, 'lng': 92.82},      # запретная зона / prohibited zone
            {'lat': 50.11, 'lng': 8.68},       # за границей / outside the boundary
        ]
        for body in bad_bodies:
            with self.subTest(body=body):
                self.assertEqual(self.client.post('/api/rides/finish', json=body).status_code, 400)
        self.assertIsNotNone(self.client.get('/api/rides/active').get_json()['ride'])

    def test_invalid_input(self):
        """Неверные поля отклоняются схемами. / Invalid fields are rejected by the schemas."""
        register = {'name': 'Тест', 'email': 'a@example.com', 'password': 'secret12'}
        for field, value in [('name', '   '), ('email', 'bad'), ('password', '123'), ('name', 5)]:
            with self.subTest(field=field, value=value):
                response = self.client.post('/api/register', json={**register, field: value})
                self.assertEqual(response.status_code, 400)
        self.register()
        self.assertEqual(self.client.post('/api/bookings', json={'carId': 1, 'date': 'завтра'}).status_code, 400)
        self.assertEqual(self.book(car_id=999).status_code, 404)
        self.assertEqual(self.start('abc').status_code, 404)


class ConcurrencyTestCase(unittest.TestCase):
    """
    Параллельные запросы на настоящем файле SQLite.
    Parallel requests against a real SQLite file.
    """

    def test_parallel_starts_give_one_active_ride(self):
        """Из 8 одновременных стартов проходит один. / One of 8 simultaneous starts wins."""
        with tempfile.TemporaryDirectory() as folder:
            class FileConfig(TestConfig):
                SQLALCHEMY_DATABASE_URI = 'sqlite:///' + os.path.join(folder, 'race.db')

            app = create_app(FileConfig)
            main = app.test_client()
            main.post('/api/register', json={'name': 'Тест', 'email': 'race@example.com', 'password': 'secret12'})
            ids = [main.post('/api/bookings', json={'carId': 1, 'date': '2026-11-24T10:00'}).get_json()['booking']['id']
                   for _ in range(8)]
            clients = []
            for _ in ids:
                client = app.test_client()
                client.post('/api/login', json={'email': 'race@example.com', 'password': 'secret12'})
                clients.append(client)
            barrier = threading.Barrier(len(ids))

            def start(pair):
                client, booking_id = pair
                barrier.wait()
                return client.post('/api/rides/start', json={'bookingId': booking_id}).status_code

            with ThreadPoolExecutor(len(ids)) as pool:
                codes = sorted(pool.map(start, zip(clients, ids)))
            self.assertEqual(codes, [200] + [409] * 7)
            with app.app_context():
                self.assertEqual(Booking.query.filter_by(status=Booking.STATUS_ACTIVE).count(), 1)
                db.engine.dispose()


class CostTestCase(unittest.TestCase):
    """
    Тарифы: поминутный, пакеты с доплатой сверх лимита.
    Tariffs: per-minute, packages with overage.
    """

    class FakeCar:
        """Машина с ценами Hyundai Solaris. / Car with Hyundai Solaris prices."""
        price_per_min, price_hour, price_day = 8, 390, 2100

    def test_costs(self):
        """Проверка всех трёх тарифов. / Check all three tariffs."""
        car = self.FakeCar()
        self.assertEqual(calculate_cost(car, 'minute', 30), 240)
        self.assertEqual(calculate_cost(car, 'hour', 100), 390)
        self.assertEqual(calculate_cost(car, 'hour', 130), 390 + 10 * 8)
        self.assertEqual(calculate_cost(car, 'day', 1440), 2100)


if __name__ == '__main__':
    unittest.main()
