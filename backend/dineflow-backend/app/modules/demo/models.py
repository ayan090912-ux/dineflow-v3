from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, String, Text
from app.core.database.connection import Base


class DemoVisitorLog(Base):
    __tablename__ = "demo_visitor_logs"

    id = Column(String(64), primary_key=True)
    session_id = Column(String(32), nullable=False, index=True)
    visitor_name = Column(String(120), nullable=False)
    visitor_email = Column(String(180), nullable=True, index=True)
    visitor_phone = Column(String(40), nullable=True)
    restaurant_name = Column(String(160), nullable=True)
    auth_provider = Column(String(24), nullable=False, default="FORM")
    preset = Column(String(32), nullable=True)
    ip_address = Column(String(64), nullable=True)
    user_agent = Column(Text, nullable=True)
    logged_in_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )
