import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.database import Base, engine
from backend.routers import outbounds, pipeline, resources, revenue

# Import models so Base.metadata sees them.
import backend.models.outbound  # noqa: F401
import backend.models.pipeline  # noqa: F401
import backend.models.resources  # noqa: F401
import backend.models.revenue  # noqa: F401


# Dev-only convenience. For prod: use Alembic migrations.
Base.metadata.create_all(bind=engine)

app = FastAPI(title="PitchOS API", version="1.0.0")

frontend_url = os.getenv("FRONTEND_URL", "http://localhost:3000")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_url],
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

