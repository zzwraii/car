"""Не более одной активной поездки на пользователя. / At most one active ride per user.

Revision ID: 0002
Revises: 0001
"""
from alembic import op
import sqlalchemy as sa

revision = '0002'
down_revision = '0001'
branch_labels = None
depends_on = None


def upgrade():
    # Если гонка уже успела создать дубли: оставить самую раннюю активную поездку,
    # остальные вернуть в «confirmed», иначе уникальный индекс не создастся.
    # If the race already produced duplicates: keep the earliest active ride and
    # return the others to "confirmed", otherwise the unique index cannot be built.
    op.execute(
        "UPDATE bookings SET status = 'confirmed', started_at = NULL "
        "WHERE status = 'active' AND id NOT IN ("
        "SELECT MIN(id) FROM bookings WHERE status = 'active' GROUP BY user_id)"
    )
    op.create_index(
        'uq_bookings_one_active_per_user', 'bookings', ['user_id'], unique=True,
        sqlite_where=sa.text("status = 'active'"),
        postgresql_where=sa.text("status = 'active'"),
    )


def downgrade():
    op.drop_index('uq_bookings_one_active_per_user', table_name='bookings')
