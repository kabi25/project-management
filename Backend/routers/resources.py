import uuid
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models.resources import Resource


router = APIRouter(prefix="/api/resources", tags=["resources"])


class ResourceIn(BaseModel):
    name: str
    role: Optional[str] = None
    email: Optional[str] = None


@router.get("/")
def list_resources(db: Session = Depends(get_db)):
    return db.query(Resource).all()


@router.post("/", status_code=201)
def create_resource(body: ResourceIn, db: Session = Depends(get_db)):
    obj = Resource(**body.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/{id}", status_code=204)
def delete_resource(id: uuid.UUID, db: Session = Depends(get_db)):
    obj = db.query(Resource).filter(Resource.id == id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(obj)
    db.commit()

