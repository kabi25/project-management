import uuid

from sqlalchemy import Column, String
from sqlalchemy.dialects.postgresql import UUID

from backend.database import Base


class Resource(Base):
    __tablename__ = "resources"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, nullable=False)
    role = Column(String)
    email = Column(String)

