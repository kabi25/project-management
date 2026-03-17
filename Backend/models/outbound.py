import uuid

from sqlalchemy import Column, Date, Integer, Numeric, String, Text, TIMESTAMP, func
from sqlalchemy.dialects.postgresql import UUID

from backend.database import Base


class Outbound(Base):
    __tablename__ = "outbounds"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    company_name = Column(String, nullable=False)
    pitch_title = Column(String)

    contact_name = Column(String)
    contact_email = Column(String)
    contact_phone = Column(String)

    pic_name = Column(String)
    pic_email = Column(String)
    pic_phone = Column(String)

    pitch_type = Column(String)
    pitch_value = Column(Numeric(12, 2))
    currency = Column(String, default="MYR")

    start_date = Column(Date)
    submission_date = Column(Date)
    expected_close_date = Column(Date)

    status = Column(String, default="Lead")  # Lead | Contacted | Proposal Sent | Negotiation | Won | Lost
    last_contacted_date = Column(Date)
    followup_alert_days = Column(Integer, default=7)

    effort_score = Column(Integer, default=3)
    strategic_score = Column(Integer, default=3)
    reputation_score = Column(Integer, default=3)
    gut_score = Column(Integer, default=3)

    priority_level = Column(String)  # High | Medium | Low (computed)
    priority_points = Column(Integer)  # computed numeric score

    notes = Column(Text)

    gmail_thread_id = Column(String)
    drive_folder_id = Column(String)
    drive_deck_id = Column(String)
    drive_costing_id = Column(String)

    source = Column(String, default="Manual")  # Manual | Gmail

    created_at = Column(TIMESTAMP(timezone=True), server_default=func.now())
    updated_at = Column(
        TIMESTAMP(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )

