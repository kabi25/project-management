import uuid
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.outbound import Outbound
from backend.models.revenue import RevenuePitch
from backend.services.revenue_service import compute_insights, compute_monthly_projection


router = APIRouter(prefix="/api/revenue", tags=["revenue"])


class RevPitchIn(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    client: Optional[str] = None
    pitch_value: Optional[float] = None
    cost_estimate: Optional[float] = None
    start_month: Optional[date] = None
    end_month: Optional[date] = None
    probability: Optional[int] = 75
    outbound_id: Optional[uuid.UUID] = None


@router.get("/pitches")
def list_rev_pitches(db: Session = Depends(get_db)):
    return db.query(RevenuePitch).order_by(RevenuePitch.created_at.desc()).all()


@router.post("/pitches", status_code=201)
def create_rev_pitch(body: RevPitchIn, db: Session = Depends(get_db)):
    obj = RevenuePitch(**body.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.patch("/pitches/{id}")
def update_rev_pitch(id: uuid.UUID, body: RevPitchIn, db: Session = Depends(get_db)):
    obj = db.query(RevenuePitch).filter(RevenuePitch.id == id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="Not found")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(obj, k, v)
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/pitches/{id}", status_code=204)
def delete_rev_pitch(id: uuid.UUID, db: Session = Depends(get_db)):
    obj = db.query(RevenuePitch).filter(RevenuePitch.id == id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(obj)
    db.commit()


@router.get("/projection")
def get_projection(
    prob_filter: int = Query(0, description="Min probability: 0=all, 50, 75, 100"),
    year: int = Query(default=None),
    db: Session = Depends(get_db),
):
    import datetime

    yr = year or datetime.date.today().year
    pitches = db.query(RevenuePitch).all()
    outbounds = db.query(Outbound).all()

    monthly = compute_monthly_projection(pitches, prob_filter)
    insights = compute_insights(pitches, outbounds)

    months_out = [{"month": m, "value": round(monthly.get((yr, m), 0.0), 2)} for m in range(1, 13)]
    return {"year": yr, "months": months_out, "insights": insights}

