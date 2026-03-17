import uuid
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.pipeline import HourEntry, PIPELINE_STAGES, PitchPipeline, PitchStage


router = APIRouter(prefix="/api/pipeline", tags=["pipeline"])

PITCH_COLORS = ["#14b8a6", "#8b5cf6", "#f59e0b", "#3b82f6", "#ec4899", "#22c55e", "#f97316"]


class PipelineIn(BaseModel):
    client: str
    outbound_id: Optional[uuid.UUID] = None
    status: Optional[str] = "Active"
    color: Optional[str] = None


class StageUpdate(BaseModel):
    status: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None


class HourIn(BaseModel):
    stage_id: uuid.UUID
    resource_id: Optional[uuid.UUID] = None
    hours: float
    date: date
    note: Optional[str] = None


@router.get("/")
def list_pipelines(db: Session = Depends(get_db)):
    return db.query(PitchPipeline).order_by(PitchPipeline.created_at.desc()).all()


@router.post("/", status_code=201)
def create_pipeline(body: PipelineIn, db: Session = Depends(get_db)):
    count = db.query(PitchPipeline).count()
    color = body.color or PITCH_COLORS[count % len(PITCH_COLORS)]
    pitch = PitchPipeline(client=body.client, outbound_id=body.outbound_id, status=body.status, color=color)
    db.add(pitch)
    db.flush()
    for i, name in enumerate(PIPELINE_STAGES):
        db.add(PitchStage(pitch_id=pitch.id, name=name, sort_order=i))
    db.commit()
    db.refresh(pitch)
    return pitch


@router.patch("/{id}")
def update_pipeline(id: uuid.UUID, body: PipelineIn, db: Session = Depends(get_db)):
    obj = db.query(PitchPipeline).filter(PitchPipeline.id == id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="Not found")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(obj, k, v)
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/{id}", status_code=204)
def delete_pipeline(id: uuid.UUID, db: Session = Depends(get_db)):
    obj = db.query(PitchPipeline).filter(PitchPipeline.id == id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(obj)
    db.commit()


@router.patch("/stages/{id}")
def update_stage(id: uuid.UUID, body: StageUpdate, db: Session = Depends(get_db)):
    obj = db.query(PitchStage).filter(PitchStage.id == id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="Not found")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(obj, k, v)
    db.commit()
    db.refresh(obj)
    return obj


@router.post("/hours", status_code=201)
def log_hours(body: HourIn, db: Session = Depends(get_db)):
    entry = HourEntry(**body.model_dump())
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/hours/{id}", status_code=204)
def delete_hours(id: uuid.UUID, db: Session = Depends(get_db)):
    obj = db.query(HourEntry).filter(HourEntry.id == id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(obj)
    db.commit()

