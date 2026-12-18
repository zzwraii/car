"""
Окружение Alembic: берёт подключение и метаданные из текущего приложения Flask.
Alembic environment: takes the connection and metadata from the current Flask app.
"""
from alembic import context
from flask import current_app

database = current_app.extensions['migrate'].db
options = current_app.extensions['migrate'].configure_args

if context.is_offline_mode():
    context.configure(
        url=database.engine.url.render_as_string(hide_password=False),
        target_metadata=database.metadata, literal_binds=True, **options,
    )
    with context.begin_transaction():
        context.run_migrations()
else:
    with database.engine.connect() as connection:
        context.configure(connection=connection, target_metadata=database.metadata, **options)
        with context.begin_transaction():
            context.run_migrations()
