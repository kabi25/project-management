import uuid

from sqlalchemy import Column, Date, ForeignKey, Integer, Numeric, String, Text, TIMESTAMP, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from backend.database import Base


PIPELINE_STAGES = [
    "Client Briefing",
    "Internal Briefing Preparation",
    "Internal Briefing",
    "Ideation Session",
    "Working Sessions",
    "Check-In (Internal)",
    "Check-In with Bosses",
    "Final Revision",
    "Submission",
    "Presentation",
]


class PitchPipeline(Base):
    __tablename__ = "pitch_pipeline"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    outbound_id = Column(UUID(as_uuid=True), ForeignKey("outbounds.id", ondelete="SET NULL"), nullable=True)
    client = Column(String, nullable=False)
    status = Column(String, default="Active")  # Active | Won | Lost | On Hold
    color = Column(String, default="#14b8a6")
    created_at = Column(TIMESTAMP(timezone=True), server_default=func.now())

    stages = relationship(
        "PitchStage",
        back_populates="pitch",
        cascade="all, delete-orphan",
        order_by="PitchStage.sort_order",
    )


class PitchStage(Base):
    __tablename__ = "pitch_stages"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    pitch_id = Column(UUID(as_uuid=True), ForeignKey("pitch_pipeline.id", ondelete="CASCADE"))
    name = Column(String, nullable=False)
    status = Column(String, default="Pending")  # Pending | In Progress | Done | Skipped
    start_date = Column(Date)
    end_date = Column(Date)
    sort_order = Column(Integer, default=0)

    pitch = relationship("PitchPipeline", back_populates="stages")
    entries = relationship("HourEntry", back_populates="stage", cascade="all, delete-orphan")


class HourEntry(Base):
    __tablename__ = "hour_entries"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    stage_id = Column(UUID(as_uuid=True), ForeignKey("pitch_stages.id", ondelete="CASCADE"))
    resource_id = Column(UUID(as_uuid=True), ForeignKey("resources.id", ondelete="SET NULL"), nullable=True)
    hours = Column(Numeric(5, 2))
    date = Column(Date)
    note = Column(Text)

    stage = relationship("PitchStage", back_populates="entries")
    resource = relationship("Resource")

