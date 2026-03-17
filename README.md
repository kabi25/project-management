# PitchOS — Project Management Stack

This repo contains a **FastAPI + PostgreSQL backend** and a **Next.js 14 frontend** for the PitchOS pitch management system.

---

## Option 1 — Run everything with Docker Compose

Requirements:
- Docker + Docker Compose installed

Steps:
1. From the repo root, start all services:
   ```bash
   docker-compose up --build
   ```
2. Once services are up:
   - Backend API: `http://localhost:8000` (health check at `/health`)
   - Frontend app: `http://localhost:3000`

To stop:
```bash
docker-compose down
```

---

## Option 2 — Run locally (without Docker)

### 1. Start PostgreSQL

Either run Postgres yourself, or use the `db` service from `docker-compose.yml`:
```bash
docker-compose up db
```

By default the backend expects:
- `DATABASE_URL=postgresql://pitchos:pitchos_secret@localhost:5432/pitchos`

You can override this via the `DATABASE_URL` env var.

### 2. Backend (FastAPI)

From the `backend/` directory:
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt

export DATABASE_URL=postgresql://pitchos:pitchos_secret@localhost:5432/pitchos  # adjust if needed
uvicorn main:app --reload --port 8000
```

The API will be available at `http://localhost:8000` (check `/health`).

### 3. Frontend (Next.js 14)

From the `frontend/` directory:
```bash
cd frontend
npm install

export NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev -- --port 3000
```

The app will be available at `http://localhost:3000`.
