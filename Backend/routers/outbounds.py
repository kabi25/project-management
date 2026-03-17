import uuid
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.outbound import Outbound
from backend.services.priority import compute_priority


router = APIRouter(prefix="/api/outbounds", tags=["outbounds"])


class OutboundIn(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    company_name: str
    pitch_title: Optional[str] = None

    contact_name: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None

    pic_name: Optional[str] = None
    pic_email: Optional[str] = None
    pic_phone: Optional[str] = None

    pitch_type: Optional[str] = None
    pitch_value: Optional[float] = None
    currency: Optional[str] = "MYR"

    start_date: Optional[date] = None
    submission_date: Optional[date] = None
    expected_close_date: Optional[date] = None

    status: Optional[str] = "Lead"
    last_contacted_date: Optional[date] = None
    followup_alert_days: Optional[int] = 7

    effort_score: Optional[int] = 3
    strategic_score: Optional[int] = 3
    reputation_score: Optional[int] = 3
    gut_score: Optional[int] = 3

    notes: Optional[str] = None

    gmail_thread_id: Optional[str] = None
    drive_folder_id: Optional[str] = None
    drive_deck_id: Optional[str] = None
    drive_costing_id: Optional[str] = None
    source: Optional[str] = "Manual"


@router.get("/")
def list_outbounds(db: Session = Depends(get_db)):
    return db.query(Outbound).order_by(Outbound.created_at.desc()).all()


@router.post("/", status_code=201)
def create_outbound(body: OutboundIn, db: Session = Depends(get_db)):
    obj = Outbound(**body.model_dump())
    pts, lvl = compute_priority(obj)
    obj.priority_points = pts
    obj.priority_level = lvl
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.get("/{id}")
def get_outbound(id: uuid.UUID, db: Session = Depends(get_db)):
    obj = db.query(Outbound).filter(Outbound.id == id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="Not found")
    return obj


@router.patch("/{id}")
def update_outbound(id: uuid.UUID, body: OutboundIn, db: Session = Depends(get_db)):
    obj = db.query(Outbound).filter(Outbound.id == id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="Not found")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(obj, k, v)
    pts, lvl = compute_priority(obj)
    obj.priority_points = pts
    obj.priority_level = lvl
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/{id}", status_code=204)
def delete_outbound(id: uuid.UUID, db: Session = Depends(get_db)):
    obj = db.query(Outbound).filter(Outbound.id == id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(obj)
    db.commit()

