## PitchOS backend (FastAPI)

### What’s implemented
- Outbounds CRUD: `/api/outbounds`
- Revenue pitches CRUD + projection endpoint: `/api/revenue/*`
- Pipeline + resources endpoints (basic CRUD)

### Environment variables
- `DATABASE_URL` (default: `postgresql://pitchos:pitchos_secret@localhost:5432/pitchos`)
- `FRONTEND_URL` (default: `http://localhost:3000`)

### Run locally (without Docker)
```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

