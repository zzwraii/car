"""
Конфигурация приложения АвтоШер.
Application configuration for AutoSher.

Все настройки читаются из переменных окружения с безопасными значениями по умолчанию
для локальной разработки.
All settings are read from environment variables with safe defaults for local development.
"""
import os
import secrets

# Абсолютный путь к корню проекта (папка, где лежит этот файл).
# Absolute path to the project root (the folder containing this file).
BASE_DIR = os.path.abspath(os.path.dirname(__file__))

# Папка instance/ для файлов, которые не попадают в git (БД, секретный ключ).
# The instance/ folder for files that are not committed to git (DB, secret key).
INSTANCE_DIR = os.path.join(BASE_DIR, 'instance')


def _load_secret_key():
    """
    Вернуть секретный ключ Flask для подписи cookie сессии.
    Return the Flask secret key used to sign the session cookie.

    Порядок: переменная окружения SECRET_KEY, затем файл instance/secret_key,
    иначе ключ генерируется и сохраняется в этот файл (чтобы сессии переживали перезапуск).
    Order: SECRET_KEY env variable, then the instance/secret_key file; otherwise a key
    is generated and saved there (so sessions survive a restart).
    """
    env_key = os.environ.get('SECRET_KEY')
    if env_key:
        return env_key
    os.makedirs(INSTANCE_DIR, exist_ok=True)
    key_path = os.path.join(INSTANCE_DIR, 'secret_key')
    if os.path.exists(key_path):
        with open(key_path, 'r', encoding='utf-8') as key_file:
            return key_file.read().strip()
    new_key = secrets.token_hex(32)
    with open(key_path, 'w', encoding='utf-8') as key_file:
        key_file.write(new_key)
    return new_key


class Config:
    """
    Базовый класс настроек Flask.
    Base Flask settings class.
    """

    # Ключ подписи сессии. / Session signing key.
    SECRET_KEY = _load_secret_key()

    # Строка подключения к БД; по умолчанию SQLite-файл instance/autosher.db.
    # Database connection string; defaults to the SQLite file instance/autosher.db.
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        'DATABASE_URL',
        'sqlite:///' + os.path.join(INSTANCE_DIR, 'autosher.db'),
    )

    # Отключаем лишнюю систему событий SQLAlchemy (экономит память).
    # Disable the unused SQLAlchemy event system (saves memory).
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Cookie сессии недоступна из JavaScript и не уходит на сторонние сайты.
    # Session cookie is hidden from JavaScript and not sent cross-site.
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = 'Lax'

    # Путь к JSON-файлу с начальным автопарком (используется только для заполнения пустой БД).
    # Path to the JSON file with the initial fleet (used only to seed an empty DB).
    CARS_SEED_FILE = os.path.join(BASE_DIR, 'data', 'cars.json')

    # Путь к JSON-файлу с зонами карты.
    # Path to the JSON file with map zones.
    ZONES_FILE = os.path.join(BASE_DIR, 'data', 'zones.json')

    # Порт локального сервера разработки. / Local dev server port.
    PORT = int(os.environ.get('PORT', 8000))

    # Режим отладки (включён по умолчанию для локального запуска).
    # Debug mode (on by default for local runs).
    DEBUG = os.environ.get('FLASK_DEBUG', '1') == '1'
