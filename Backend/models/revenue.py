import uuid

from sqlalchemy import Column, Date, ForeignKey, Integer, Numeric, String, TIMESTAMP, func
from sqlalchemy.dialects.postgresql import UUID

from backend.database import Base


class RevenuePitch(Base):
    __tablename__ = "revenue_pitches"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    outbound_id = Column(UUID(as_uuid=True), ForeignKey("outbounds.id", ondelete="SET NULL"), nullable=True)
    name = Column(String, nullable=False)
    client = Column(String)
    pitch_value = Column(Numeric(12, 2))
    cost_estimate = Column(Numeric(12, 2))
    start_month = Column(Date)  # stored as first day of month
    end_month = Column(Date)  # stored as first day of month
    probability = Column(Integer, default=75)  # 25 | 50 | 75 | 100
    created_at = Column(TIMESTAMP(timezone=True), server_default=func.now())

