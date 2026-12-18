"""
Слой логики (Services): регистрация и вход пользователей.
Logic layer: user registration and login.

Пароли хешируются werkzeug.security (scrypt/pbkdf2 с солью); в БД хранится только хеш.
Passwords are hashed with werkzeug.security (salted scrypt/pbkdf2); only the hash is stored.
"""
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from database import db, User
from .errors import ServiceError

def _normalize_email(email):
    """
    Привести email к виду для хранения и поиска: без пробелов, в нижнем регистре.
    Normalise email for storage and lookup: trimmed, lower-case.
    """
    return (email or '').strip().lower()


def register_user(name, email, password):
    """
    Зарегистрировать нового пользователя.
    Register a new user.

    Формат полей уже проверен схемой RegisterSchema.
    Field formats are already validated by RegisterSchema.

    :raises ServiceError: 409, если email занят / 409 if the email is taken
    :return: созданный User / the created User
    """
    email = _normalize_email(email)
    if User.query.filter_by(email=email).first():
        raise ServiceError('Email уже зарегистрирован', status=409)
    user = User(name=name, email=email, password_hash=generate_password_hash(password))
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:
        # Параллельная регистрация с тем же email. / A parallel sign-up with the same email.
        db.session.rollback()
        raise ServiceError('Email уже зарегистрирован', status=409)
    return user


def authenticate(email, password):
    """
    Проверить email и пароль.
    Check email and password.

    :raises ServiceError: 401 при неверной паре / 401 on a wrong pair
    :return: найденный User / the matching User
    """
    user = User.query.filter_by(email=_normalize_email(email)).first()
    # Одинаковое сообщение для обоих случаев, чтобы не раскрывать, существует ли email.
    # Same message for both cases so we do not reveal whether the email exists.
    if not user or not check_password_hash(user.password_hash, password or ''):
        raise ServiceError('Неверный email или пароль', status=401)
    return user


def get_user(user_id):
    """
    Найти пользователя по id (или None).
    Find a user by id (or None).
    """
    return db.session.get(User, user_id) if user_id else None
