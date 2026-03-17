# ============================================================
# backend/database.py
# ============================================================
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
import os

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://pitchos:pitchos_secret@localhost:5432/pitchos")

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ============================================================
# backend/models/outbound.py
# ============================================================
from sqlalchemy import Column, String, Numeric, Integer, Date, Text, TIMESTAMP, func
from sqlalchemy.dialects.postgresql import UUID
import uuid
from database import Base

class Outbound(Base):
    __tablename__ = "outbounds"

    id                  = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    company_name        = Column(String, nullable=False)
    pitch_title         = Column(String)
    contact_name        = Column(String)
    contact_email       = Column(String)
    contact_phone       = Column(String)
    pic_name            = Column(String)
    pic_email           = Column(String)
    pic_phone           = Column(String)
    pitch_type          = Column(String)  # Website Revamp | App Development | Branding | SMM | Retainer | Consulting | Other
    pitch_value         = Column(Numeric(12, 2))
    currency            = Column(String, default="MYR")
    start_date          = Column(Date)
    submission_date     = Column(Date)
    expected_close_date = Column(Date)
    status              = Column(String, default="Lead")  # Lead | Contacted | Proposal Sent | Negotiation | Won | Lost
    last_contacted_date = Column(Date)
    followup_alert_days = Column(Integer, default=7)
    effort_score        = Column(Integer, default=3)
    strategic_score     = Column(Integer, default=3)
    reputation_score    = Column(Integer, default=3)
    gut_score           = Column(Integer, default=3)
    priority_level      = Column(String)   # High | Medium | Low (computed)
    priority_points     = Column(Integer)  # numeric score (computed)
    notes               = Column(Text)
    gmail_thread_id     = Column(String)
    drive_folder_id     = Column(String)
    drive_deck_id       = Column(String)
    drive_costing_id    = Column(String)
    source              = Column(String, default="Manual")  # Manual | Gmail
    created_at          = Column(TIMESTAMP(timezone=True), server_default=func.now())
    updated_at          = Column(TIMESTAMP(timezone=True), server_default=func.now(), onupdate=func.now())


# ============================================================
# backend/models/pipeline.py
# ============================================================
from sqlalchemy import Column, String, Date, Integer, ForeignKey, TIMESTAMP, func, Numeric
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
import uuid
from database import Base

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

    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    outbound_id = Column(UUID(as_uuid=True), ForeignKey("outbounds.id", ondelete="SET NULL"), nullable=True)
    client      = Column(String, nullable=False)
    status      = Column(String, default="Active")  # Active | Won | Lost | On Hold
    color       = Column(String, default="#14b8a6")
    created_at  = Column(TIMESTAMP(timezone=True), server_default=func.now())

    stages = relationship("PitchStage", back_populates="pitch", cascade="all, delete-orphan", order_by="PitchStage.sort_order")


class PitchStage(Base):
    __tablename__ = "pitch_stages"

    id         = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    pitch_id   = Column(UUID(as_uuid=True), ForeignKey("pitch_pipeline.id", ondelete="CASCADE"))
    name       = Column(String, nullable=False)
    status     = Column(String, default="Pending")  # Pending | In Progress | Done | Skipped
    start_date = Column(Date)
    end_date   = Column(Date)
    sort_order = Column(Integer, default=0)

    pitch   = relationship("PitchPipeline", back_populates="stages")
    entries = relationship("HourEntry", back_populates="stage", cascade="all, delete-orphan")


class HourEntry(Base):
    __tablename__ = "hour_entries"

    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    stage_id    = Column(UUID(as_uuid=True), ForeignKey("pitch_stages.id", ondelete="CASCADE"))
    resource_id = Column(UUID(as_uuid=True), ForeignKey("resources.id", ondelete="SET NULL"), nullable=True)
    hours       = Column(Numeric(5, 2))
    date        = Column(Date)
    note        = Column(Text)

    stage    = relationship("PitchStage", back_populates="entries")
    resource = relationship("Resource")


# ============================================================
# backend/models/resources.py
# ============================================================
from sqlalchemy import Column, String
from sqlalchemy.dialects.postgresql import UUID
import uuid
from database import Base

class Resource(Base):
    __tablename__ = "resources"

    id    = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name  = Column(String, nullable=False)
    role  = Column(String)
    email = Column(String)


# ============================================================
# backend/models/revenue.py
# ============================================================
from sqlalchemy import Column, String, Numeric, Integer, Date, ForeignKey, TIMESTAMP, func
from sqlalchemy.dialects.postgresql import UUID
import uuid
from database import Base

class RevenuePitch(Base):
    __tablename__ = "revenue_pitches"

    id            = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    outbound_id   = Column(UUID(as_uuid=True), ForeignKey("outbounds.id", ondelete="SET NULL"), nullable=True)
    name          = Column(String, nullable=False)
    client        = Column(String)
    pitch_value   = Column(Numeric(12, 2))
    cost_estimate = Column(Numeric(12, 2))
    start_month   = Column(Date)  # stored as first day of month
    end_month     = Column(Date)
    probability   = Column(Integer, default=75)  # 25 | 50 | 75 | 100
    created_at    = Column(TIMESTAMP(timezone=True), server_default=func.now())


# ============================================================
# backend/services/priority.py
# ============================================================
from datetime import date

def compute_priority(outbound) -> tuple[int, str]:
    value = float(outbound.pitch_value or 0)
    value_score = 30 if value >= 100000 else 20 if value >= 50000 else 10 if value >= 20000 else 5

    if outbound.submission_date:
        days_left = (outbound.submission_date - date.today()).days
        deadline_score = 30 if days_left <= 7 else 20 if days_left <= 14 else 10 if days_left <= 30 else 5
    else:
        deadline_score = 5

    effort_score     = (6 - (outbound.effort_score or 3)) * 4
    strategic_score  = (outbound.strategic_score or 3) * 5
    reputation_score = (outbound.reputation_score or 3) * 3
    gut_score        = (outbound.gut_score or 3) * 4

    total = value_score + deadline_score + effort_score + strategic_score + reputation_score + gut_score
    level = "High" if total >= 70 else "Medium" if total >= 45 else "Low"
    return total, level


# ============================================================
# backend/services/revenue_service.py
# ============================================================
from datetime import date
from dateutil.relativedelta import relativedelta

def month_range(start: date, end: date):
    """Yields (year, month) tuples between start and end inclusive."""
    cur = start.replace(day=1)
    end = end.replace(day=1)
    while cur <= end:
        yield cur.year, cur.month
        cur += relativedelta(months=1)

def compute_monthly_projection(revenue_pitches: list, prob_filter: int = 0) -> dict:
    """
    Returns dict keyed by (year, month) -> weighted revenue.
    prob_filter: minimum probability to include (0 = all).
    """
    totals = {}
    for p in revenue_pitches:
        if not p.start_month or not p.end_month:
            continue
        if (p.probability or 0) < prob_filter:
            continue
        months = list(month_range(p.start_month, p.end_month))
        if not months:
            continue
        monthly_raw = float(p.pitch_value or 0) / len(months)
        monthly_weighted = monthly_raw * ((p.probability or 0) / 100)
        for ym in months:
            totals[ym] = totals.get(ym, 0) + monthly_weighted
    return totals

def compute_insights(revenue_pitches: list, outbounds: list) -> dict:
    proj_all  = compute_monthly_projection(revenue_pitches, 0)
    proj_100  = compute_monthly_projection(revenue_pitches, 100)
    cur_year  = date.today().year

    annual_weighted = sum(v for (y, _), v in proj_all.items() if y == cur_year)
    annual_bestcase = sum(float(p.pitch_value or 0) for p in revenue_pitches
                          if p.start_month and p.start_month.year <= cur_year
                          and p.end_month   and p.end_month.year   >= cur_year)

    monthly_vals = {m: proj_all.get((cur_year, m), 0) for m in range(1, 13)}
    peak_month   = max(monthly_vals, key=monthly_vals.get, default=None)
    dry_months   = [m for m, v in monthly_vals.items() if v < 20000]

    won   = [o for o in outbounds if o.status == "Won"]
    lost  = [o for o in outbounds if o.status == "Lost"]
    win_rate = len(won) / (len(won) + len(lost)) * 100 if (won or lost) else 0
    avg_deal  = sum(float(o.pitch_value or 0) for o in won) / len(won) if won else 0

    profitability = []
    for p in revenue_pitches:
        if p.pitch_value and p.cost_estimate:
            margin = (float(p.pitch_value) - float(p.cost_estimate)) / float(p.pitch_value) * 100
            profitability.append({"name": p.name, "client": p.client, "margin_pct": round(margin, 1)})

    return {
        "annual_weighted":  round(annual_weighted, 2),
        "annual_best_case": round(annual_bestcase, 2),
        "avg_monthly":      round(annual_weighted / 12, 2),
        "peak_month":       peak_month,
        "dry_months":       dry_months,
        "win_rate_pct":     round(win_rate, 1),
        "avg_deal_size":    round(avg_deal, 2),
        "profitability":    profitability,
    }


# ============================================================
# backend/routers/outbounds.py
# ============================================================
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models.outbound import Outbound
from services.priority import compute_priority
from pydantic import BaseModel
from typing import Optional
from datetime import date
import uuid

router = APIRouter(prefix="/api/outbounds", tags=["outbounds"])

class OutboundIn(BaseModel):
    company_name:        str
    pitch_title:         Optional[str] = None
    contact_name:        Optional[str] = None
    contact_email:       Optional[str] = None
    contact_phone:       Optional[str] = None
    pic_name:            Optional[str] = None
    pic_email:           Optional[str] = None
    pic_phone:           Optional[str] = None
    pitch_type:          Optional[str] = None
    pitch_value:         Optional[float] = None
    start_date:          Optional[date] = None
    submission_date:     Optional[date] = None
    expected_close_date: Optional[date] = None
    status:              Optional[str] = "Lead"
    last_contacted_date: Optional[date] = None
    followup_alert_days: Optional[int] = 7
    effort_score:        Optional[int] = 3
    strategic_score:     Optional[int] = 3
    reputation_score:    Optional[int] = 3
    gut_score:           Optional[int] = 3
    notes:               Optional[str] = None
    gmail_thread_id:     Optional[str] = None

    class Config:
        from_attributes = True

@router.get("/")
def list_outbounds(db: Session = Depends(get_db)):
    rows = db.query(Outbound).order_by(Outbound.created_at.desc()).all()
    return rows

@router.post("/", status_code=201)
def create_outbound(body: OutboundIn, db: Session = Depends(get_db)):
    obj = Outbound(**body.model_dump())
    pts, lvl = compute_priority(obj)
    obj.priority_points = pts
    obj.priority_level  = lvl
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj

@router.get("/{id}")
def get_outbound(id: uuid.UUID, db: Session = Depends(get_db)):
    obj = db.query(Outbound).filter(Outbound.id == id).first()
    if not obj:
        raise HTTPException(404, "Not found")
    return obj

@router.patch("/{id}")
def update_outbound(id: uuid.UUID, body: OutboundIn, db: Session = Depends(get_db)):
    obj = db.query(Outbound).filter(Outbound.id == id).first()
    if not obj:
        raise HTTPException(404, "Not found")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(obj, k, v)
    pts, lvl = compute_priority(obj)
    obj.priority_points = pts
    obj.priority_level  = lvl
    db.commit()
    db.refresh(obj)
    return obj

@router.delete("/{id}", status_code=204)
def delete_outbound(id: uuid.UUID, db: Session = Depends(get_db)):
    obj = db.query(Outbound).filter(Outbound.id == id).first()
    if not obj:
        raise HTTPException(404, "Not found")
    db.delete(obj)
    db.commit()


# ============================================================
# backend/routers/revenue.py
# ============================================================
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from database import get_db
from models.revenue import RevenuePitch
from models.outbound import Outbound
from services.revenue_service import compute_monthly_projection, compute_insights
from pydantic import BaseModel
from typing import Optional
from datetime import date
import uuid

router = APIRouter(prefix="/api/revenue", tags=["revenue"])

class RevPitchIn(BaseModel):
    name:          str
    client:        Optional[str] = None
    pitch_value:   Optional[float] = None
    cost_estimate: Optional[float] = None
    start_month:   Optional[date] = None
    end_month:     Optional[date] = None
    probability:   Optional[int] = 75
    outbound_id:   Optional[uuid.UUID] = None

    class Config:
        from_attributes = True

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
        from fastapi import HTTPException
        raise HTTPException(404, "Not found")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(obj, k, v)
    db.commit()
    db.refresh(obj)
    return obj

@router.delete("/pitches/{id}", status_code=204)
def delete_rev_pitch(id: uuid.UUID, db: Session = Depends(get_db)):
    obj = db.query(RevenuePitch).filter(RevenuePitch.id == id).first()
    if not obj:
        from fastapi import HTTPException
        raise HTTPException(404, "Not found")
    db.delete(obj)
    db.commit()

@router.get("/projection")
def get_projection(
    prob_filter: int = Query(0, description="Min probability: 0=all, 50, 75, 100"),
    year: int = Query(default=None),
    db: Session = Depends(get_db)
):
    import datetime
    yr = year or datetime.date.today().year
    pitches   = db.query(RevenuePitch).all()
    outbounds = db.query(Outbound).all()
    monthly   = compute_monthly_projection(pitches, prob_filter)
    insights  = compute_insights(pitches, outbounds)
    months_out = []
    for m in range(1, 13):
        months_out.append({"month": m, "value": round(monthly.get((yr, m), 0), 2)})
    return {"year": yr, "months": months_out, "insights": insights}


# ============================================================
# backend/routers/pipeline.py  (abbreviated — full CRUD)
# ============================================================
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models.pipeline import PitchPipeline, PitchStage, HourEntry, PIPELINE_STAGES
from pydantic import BaseModel
from typing import Optional
from datetime import date
import uuid

router = APIRouter(prefix="/api/pipeline", tags=["pipeline"])

PITCH_COLORS = ["#14b8a6","#8b5cf6","#f59e0b","#3b82f6","#ec4899","#22c55e","#f97316"]

class PipelineIn(BaseModel):
    client:      str
    outbound_id: Optional[uuid.UUID] = None
    status:      Optional[str] = "Active"
    color:       Optional[str] = None

class StageUpdate(BaseModel):
    status:     Optional[str] = None
    start_date: Optional[date] = None
    end_date:   Optional[date] = None

class HourIn(BaseModel):
    stage_id:    uuid.UUID
    resource_id: Optional[uuid.UUID] = None
    hours:       float
    date:        date
    note:        Optional[str] = None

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
    if not obj: raise HTTPException(404, "Not found")
    for k, v in body.model_dump(exclude_unset=True).items(): setattr(obj, k, v)
    db.commit(); db.refresh(obj); return obj

@router.delete("/{id}", status_code=204)
def delete_pipeline(id: uuid.UUID, db: Session = Depends(get_db)):
    obj = db.query(PitchPipeline).filter(PitchPipeline.id == id).first()
    if not obj: raise HTTPException(404, "Not found")
    db.delete(obj); db.commit()

@router.patch("/stages/{id}")
def update_stage(id: uuid.UUID, body: StageUpdate, db: Session = Depends(get_db)):
    obj = db.query(PitchStage).filter(PitchStage.id == id).first()
    if not obj: raise HTTPException(404, "Not found")
    for k, v in body.model_dump(exclude_unset=True).items(): setattr(obj, k, v)
    db.commit(); db.refresh(obj); return obj

@router.post("/hours", status_code=201)
def log_hours(body: HourIn, db: Session = Depends(get_db)):
    entry = HourEntry(**body.model_dump())
    db.add(entry); db.commit(); db.refresh(entry); return entry

@router.delete("/hours/{id}", status_code=204)
def delete_hours(id: uuid.UUID, db: Session = Depends(get_db)):
    obj = db.query(HourEntry).filter(HourEntry.id == id).first()
    if not obj: raise HTTPException(404, "Not found")
    db.delete(obj); db.commit()


# ============================================================
# backend/routers/resources.py
# ============================================================
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models.resources import Resource
from pydantic import BaseModel
from typing import Optional
import uuid

router = APIRouter(prefix="/api/resources", tags=["resources"])

class ResourceIn(BaseModel):
    name:  str
    role:  Optional[str] = None
    email: Optional[str] = None

@router.get("/")
def list_resources(db: Session = Depends(get_db)):
    return db.query(Resource).all()

@router.post("/", status_code=201)
def create_resource(body: ResourceIn, db: Session = Depends(get_db)):
    obj = Resource(**body.model_dump()); db.add(obj); db.commit(); db.refresh(obj); return obj

@router.delete("/{id}", status_code=204)
def delete_resource(id: uuid.UUID, db: Session = Depends(get_db)):
    obj = db.query(Resource).filter(Resource.id == id).first()
    if not obj: raise HTTPException(404, "Not found")
    db.delete(obj); db.commit()


# ============================================================
# backend/main.py
# ============================================================
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import Base, engine
from routers import outbounds, revenue, pipeline, resources

# Import all models so Alembic / create_all sees them
import models.outbound
import models.pipeline
import models.resources
import models.revenue

Base.metadata.create_all(bind=engine)  # dev only — use Alembic in prod

app = FastAPI(title="PitchOS API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(outbounds.router)
app.include_router(revenue.router)
app.include_router(pipeline.router)
app.include_router(resources.router)

@app.get("/health")
def health():
    return {"status": "ok"}
