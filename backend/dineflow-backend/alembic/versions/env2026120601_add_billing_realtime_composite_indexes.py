"""Add composite indexes for billing, orders, and table sessions

Revision ID: env2026120601
Revises: env2026103101
Create Date: 2026-12-06 20:30:00

"""
from typing import Sequence, Union
from alembic import op

revision: str = 'env2026120601'
down_revision: Union[str, None] = 'env2026103101'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE INDEX IF NOT EXISTS ix_orders_rest_sess_status ON orders (restaurant_id, table_session_id, status);")
    op.execute("CREATE INDEX IF NOT EXISTS ix_orders_rest_tbl_created ON orders (restaurant_id, table_number, created_at);")
    op.execute("CREATE INDEX IF NOT EXISTS ix_bills_rest_sess_status ON bills (restaurant_id, table_session_id, status);")
    op.execute("CREATE INDEX IF NOT EXISTS ix_table_sessions_rest_tbl_status ON table_sessions (restaurant_id, table_number, status);")


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_table_sessions_rest_tbl_status;")
    op.execute("DROP INDEX IF EXISTS ix_bills_rest_sess_status;")
    op.execute("DROP INDEX IF EXISTS ix_orders_rest_tbl_created;")
    op.execute("DROP INDEX IF EXISTS ix_orders_rest_sess_status;")
