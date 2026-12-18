"""
Точка входа приложения АвтоШер (Flask).
AutoSher application entry point (Flask).

Запуск / Run:
    python app.py        →  http://127.0.0.1:8000

Слои бэкенда / Backend layers:
    routes/    — Presentation: HTTP-маршруты и JSON-ответы / HTTP routes and JSON responses
    services/  — Logic: бизнес-правила (авторизация, брони, расчёт стоимости) / business rules
    database/  — Data: модели SQLAlchemy и заполнение БД / SQLAlchemy models and DB seeding
"""
import os

from flask import Flask
from flask_migrate import Migrate

from config import BASE_DIR, Config
from database import db, init_database
from routes import api, pages

# Миграции схемы БД (Alembic). / DB schema migrations (Alembic).
migrate = Migrate(directory=os.path.join(BASE_DIR, 'migrations'), render_as_batch=True)


def create_app(config_class=Config):
    """
    Фабрика приложения: создаёт Flask, подключает БД и маршруты.
    Application factory: creates Flask, wires the DB and routes.

    :param config_class: класс настроек (можно подменить в тестах) / settings class (replaceable in tests)
    :return: готовый экземпляр Flask / configured Flask instance
    """
    app = Flask(__name__, template_folder='templates', static_folder='static')
    app.config.from_object(config_class)
    # Отдавать JSON с кириллицей как есть, а не \uXXXX. / Return Cyrillic JSON as-is, not \uXXXX.
    app.json.ensure_ascii = False

    db.init_app(app)
    migrate.init_app(app, db)
    app.register_blueprint(pages)
    app.register_blueprint(api)
    init_database(app)
    return app


# Экземпляр приложения для `python app.py` и `flask --app app run`.
# App instance for `python app.py` and `flask --app app run`.
app = create_app()

if __name__ == '__main__':
    app.run(debug=app.config['DEBUG'], port=app.config['PORT'])
