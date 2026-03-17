# PitchOS — Full System Build Prompt

## Project Overview
Build **PitchOS**, a pitch lifecycle management system for a digital marketing agency. It helps the team manage active pitches, track outreach, prioritize opportunities, forecast revenue, and automate administrative tasks like folder creation and follow-up drafting.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router, TypeScript) |
| Backend | FastAPI (Python 3.11+) |
| Database | PostgreSQL (self-hosted via Docker or bare metal) |
| ORM | SQLAlchemy 2.0 + Alembic (migrations) |
| Auth | Supabase Auth (JWT, Google OAuth) |
| File Storage | Cloudflare R2 or local volume |
| Google Integration | Google Drive API, Gmail API (OAuth 2.0) |
| Email Drafting | Gmail Compose URL (mailto deep link) + Gmail API |
| AI Layer | Anthropic Claude API (claude-sonnet-4-20250514) via OpenRouter |
| Styling | Tailwind CSS + shadcn/ui |
| Deployment | Frontend → Vercel, Backend → Railway or VPS |

---

## Design System
- Dark theme: `slate-950` background, `slate-800/700` cards, `teal-600` primary accent
- Font: Inter
- Consistent teal/emerald accent across all modules
- Responsive — optimized for desktop-first but mobile-accessible

---

## Database Schema

### Table: `outbounds`
```sql
id                  UUID PRIMARY KEY
company_name        TEXT NOT NULL
pitch_title         TEXT
contact_name        TEXT
contact_email       TEXT
contact_phone       TEXT
pic_name            TEXT
pic_email           TEXT
pic_phone           TEXT
pitch_type          TEXT  -- enum: Website Revamp, App Development, Branding, Social Media Management, Retainer Services, Consulting, Other
pitch_value         NUMERIC(12,2)
currency            TEXT DEFAULT 'MYR'
start_date          DATE
submission_date     DATE
expected_close_date DATE
status              TEXT  -- enum: Lead, Contacted, Proposal Sent, Negotiation, Won, Lost
last_contacted_date DATE
followup_alert_days INT DEFAULT 7
effort_score        INT CHECK (effort_score BETWEEN 1 AND 5)
strategic_score     INT CHECK (strategic_score BETWEEN 1 AND 5)
reputation_score    INT CHECK (reputation_score BETWEEN 1 AND 5)
gut_score           INT CHECK (gut_score BETWEEN 1 AND 5)
priority_level      TEXT  -- computed: High / Medium / Low
priority_points     INT   -- computed numeric score
notes               TEXT
gmail_thread_id     TEXT  -- linked Gmail thread
drive_folder_id     TEXT  -- linked Google Drive folder
drive_deck_id       TEXT  -- linked pitch deck file
drive_costing_id    TEXT  -- linked costing file
source              TEXT  -- Manual, Gmail
created_at          TIMESTAMPTZ DEFAULT now()
updated_at          TIMESTAMPTZ DEFAULT now()
```

### Table: `pitch_pipeline`
```sql
id              UUID PRIMARY KEY
outbound_id     UUID REFERENCES outbounds(id) ON DELETE CASCADE
client          TEXT
status          TEXT  -- Active, Won, Lost, On Hold
color           TEXT
created_at      TIMESTAMPTZ DEFAULT now()
```

### Table: `pitch_stages`
```sql
id          UUID PRIMARY KEY
pitch_id    UUID REFERENCES pitch_pipeline(id) ON DELETE CASCADE
name        TEXT  -- one of the 10 defined stages
status      TEXT  -- Pending, In Progress, Done, Skipped
start_date  DATE
end_date    DATE
sort_order  INT
```

### Table: `resources`
```sql
id      UUID PRIMARY KEY
name    TEXT NOT NULL
role    TEXT
email   TEXT
```

### Table: `hour_entries`
```sql
id          UUID PRIMARY KEY
stage_id    UUID REFERENCES pitch_stages(id) ON DELETE CASCADE
resource_id UUID REFERENCES resources(id)
hours       NUMERIC(5,2)
date        DATE
note        TEXT
```

### Table: `revenue_pitches`
```sql
id            UUID PRIMARY KEY
outbound_id   UUID REFERENCES outbounds(id) ON DELETE SET NULL
name          TEXT NOT NULL
client        TEXT
pitch_value   NUMERIC(12,2)
start_month   DATE  -- first day of month
end_month     DATE  -- first day of month
probability   INT   -- 25, 50, 75, 100
cost_estimate NUMERIC(12,2)  -- for profitability calc
created_at    TIMESTAMPTZ DEFAULT now()
```

---

## Module 1: Outbound Tracker

### UI Fields (matches Excel master sheet)
Display as a rich data table with inline editing and a full add/edit modal:

- Company Name
- Pitch Title
- Contact Person Name
- Contact Email
- Contact Phone
- PIC Name (Person in Charge — internal)
- PIC Email
- PIC Phone
- Pitch Type (dropdown: Website Revamp, App Development, Branding, Social Media Management, Retainer Services, Consulting, Other)
- Pitch Value (RM)
- Start Date
- Submission Date
- Expected Close Date
- Status (Lead → Contacted → Proposal Sent → Negotiation → Won / Lost)
- Last Contacted Date
- Follow-Up Alert Days (default: 7)
- Notes

### Priority Scoring System
Compute automatically on save. Weighted formula:

```python
def compute_priority(outbound):
    value = outbound.pitch_value or 0
    value_score = 30 if value >= 100000 else 20 if value >= 50000 else 10 if value >= 20000 else 5

    days_left = (outbound.submission_date - date.today()).days if outbound.submission_date else 999
    deadline_score = 30 if days_left <= 7 else 20 if days_left <= 14 else 10 if days_left <= 30 else 5

    effort_score = (6 - (outbound.effort_score or 3)) * 4
    strategic_score = (outbound.strategic_score or 3) * 5
    reputation_score = (outbound.reputation_score or 3) * 3
    gut_score = (outbound.gut_score or 3) * 4

    total = value_score + deadline_score + effort_score + strategic_score + reputation_score + gut_score
    level = "High" if total >= 70 else "Medium" if total >= 45 else "Low"
    return total, level
```

### Follow-Up Alert
- Show 🔔 badge on any row where `last_contacted_date` is older than `followup_alert_days`
- Dashboard surfaces these as a reminder panel

### Gmail Integration (Phase 1 — OAuth pull)
**Endpoint:** `GET /api/gmail/enquiries`
- Authenticate user via Google OAuth (scope: `gmail.readonly`)
- Search inbox for emails matching a designated agency inbox label or sender filter
- For each unread thread: extract sender name, email, subject, body snippet
- Return as candidate outbound entries
- Frontend shows a "Review & Import" drawer — user confirms before saving

**Endpoint:** `GET /api/gmail/thread/{thread_id}`
- Fetch full thread for context
- Pass to Claude API to extract: company name, PIC details, pitch type, any mentioned budget or timeline
- Return structured JSON to pre-fill the outbound form

**Smart extraction prompt (Claude):**
```
You are a business development assistant at a digital marketing agency in Malaysia.
Given the following email thread, extract:
- Company name
- Contact person name and email
- Any mentioned budget or project value
- Project type (Website Revamp / App Development / Branding / Social Media / Retainer / Consulting)
- Any mentioned deadlines or timelines
- Key context notes

Return as JSON only. If a field is unclear, return null.

Email thread:
{thread_content}
```

### Google Drive Automation
**Trigger:** User clicks "Proceed to Proposal" on an outbound entry.

**Endpoint:** `POST /api/drive/create-pitch-folder`
```python
# Steps:
# 1. Create folder: "Pitches / {Company Name} — {Pitch Title} — {YYYY-MM}"
# 2. Inside folder, create empty Google Slides file: "{Company Name} — Pitch Deck"
# 3. Inside folder, create empty Google Sheets file: "{Company Name} — Costing"
#    (copy from company template sheet ID if configured)
# 4. Save folder_id, deck_id, costing_id back to outbound record
# 5. Return Drive folder URL to frontend — open in new tab
```

**Trigger:** User clicks "Costing Only"
- Create only the costing sheet (copy from template)
- Save and return URL

### Follow-Up Email Drafting
**Endpoint:** `POST /api/gmail/draft-followup`
- Fetch the linked Gmail thread for the outbound
- Pass thread to Claude to generate a contextual follow-up email
- Return: subject, body
- Frontend opens Gmail compose URL:
```
https://mail.google.com/mail/?view=cm&to={contact_email}&su={subject}&body={body}
```

**Follow-up prompt (Claude):**
```
You are a business development executive at a digital marketing agency in Malaysia.
Based on the email thread below, draft a professional, warm, and concise follow-up email.
The goal is to re-engage the prospect and move them toward a decision.
Keep it under 150 words. Do not be pushy. Be helpful and human.

Thread context:
{thread_content}

Last contact: {last_contacted_date}
Pitch: {pitch_title} for {company_name}
Current status: {status}

Return JSON: { "subject": "...", "body": "..." }
```

---

## Module 2: Calendar (Pitch Timeline)

### Gantt View
- Horizontal timeline showing all outbounds with `start_date` and `submission_date`
- Each row: company name + pitch title label
- Bar color = mapped to `status` (Lead=purple, Contacted=blue, Proposal Sent=amber, Negotiation=orange, Won=green, Lost=red)
- **Red vertical "Today" line**
- Submission date marker: white circle on bar end
- Expected close date marker: yellow diamond
- **Draggable bars:** drag to shift `start_date` + `submission_date` together; drag right edge to extend submission date only
- On drag end: PATCH `/api/outbounds/{id}` with new dates

### Monthly Grid View
- Standard month calendar
- Each day cell shows colored pill badges for pitches active on that day
- Navigate forward/back by month

---

## Module 3: Revenue Projection

### Pitch List Fields
- Pitch name
- Client
- Pitch value (RM)
- Cost estimate (RM) — for profitability
- Start month (month picker)
- End month (month picker)
- Probability: 25% / 50% / 75% / 100% (toggle buttons)

### Monthly Distribution Logic
```python
def distribute_monthly(pitch):
    start = pitch.start_month  # e.g. 2025-01-01
    end = pitch.end_month      # e.g. 2025-12-01
    months = month_diff(start, end) + 1
    monthly_value = pitch.pitch_value / months
    monthly_weighted = monthly_value * (pitch.probability / 100)
    return monthly_weighted  # applied to each month in range
```

### Probability Filter Controller
- Toggle: All | 50%+ | 75%+ | 100% only
- Filters which pitches are included in projection totals

### Revenue Insights Panel
Auto-compute and display:

1. **Projected Annual Revenue** — sum of all weighted monthly values for current year
2. **Best-case Annual Revenue** — all pitches at 100%
3. **Average Monthly Revenue** — annual / 12
4. **Pipeline Coverage Ratio** — total pipeline value / revenue target (if target is set)
5. **Profitability per Pitch** — `(pitch_value - cost_estimate) / pitch_value * 100`
6. **Peak Revenue Month** — month with highest projected revenue
7. **Dry Month Alert** — any month below a threshold (configurable, default RM 20,000)
8. **Win Rate** — Won / (Won + Lost) from outbound tracker
9. **Average Deal Size** — mean pitch value across Won deals
10. **Revenue by Pitch Type** — breakdown by pitch type (retainer vs project)

### Projection Table
Full-width table: rows = pitches, columns = Jan–Dec + Total
- Each cell: weighted monthly value or "–"
- Totals row at bottom
- Profitability column: `(value - cost) / value` as %

### Bar Chart
- Monthly bar chart for current year
- Stacked or grouped: weighted vs best-case overlay toggle

---

## Module 4: Pitch Pipeline

### Stages (in order)
1. Client Briefing
2. Internal Briefing Preparation
3. Internal Briefing
4. Ideation Session
5. Working Sessions
6. Check-In (Internal Team Alignment)
7. Check-In with Bosses
8. Final Revision
9. Submission
10. Presentation (optional)

Each stage:
- Status: Pending / In Progress / Done / Skipped
- Start date / End date
- Overdue detection (end_date < today and not Done)
- Hour entries: resource + hours + date + note

### Hours Summary per Pitch
- Individual hours per team member
- Collective total
- Visual breakdown

---

## Module 5: Dashboard

Widgets:
- Active pitches count
- Total pipeline value (RM)
- Won count + win rate %
- Follow-up reminders (overdue contacts)
- Overdue pitch stage alerts
- Revenue projection summary (current month projected)
- Top priority pitches (top 3 by priority score)
- Hours logged this month

---

## Module 6: Resources

- Add/remove team members (name, role, email)
- Total hours per person across all pitches
- Pitches they are currently assigned to

---

## API Structure (FastAPI)

```
/api/outbounds          GET, POST
/api/outbounds/{id}     GET, PATCH, DELETE
/api/outbounds/{id}/priority    GET (recompute)

/api/pipeline           GET, POST
/api/pipeline/{id}      GET, PATCH, DELETE
/api/stages/{id}        PATCH

/api/hours              POST
/api/hours/{id}         DELETE

/api/resources          GET, POST, DELETE

/api/revenue-pitches    GET, POST
/api/revenue-pitches/{id}   PATCH, DELETE
/api/revenue/projection GET  -- returns monthly totals + insights

/api/gmail/enquiries    GET  -- pull new enquiries
/api/gmail/thread/{id}  GET  -- fetch + extract thread
/api/gmail/draft-followup   POST

/api/drive/create-pitch-folder  POST
/api/drive/create-costing       POST

/api/calendar/gantt     GET  -- returns all outbounds with date fields
```

---

## Environment Variables

```env
# App
DATABASE_URL=postgresql://user:pass@localhost:5432/pitchos
SECRET_KEY=your-secret-key
FRONTEND_URL=http://localhost:3000

# Anthropic
ANTHROPIC_API_KEY=sk-ant-...

# Google OAuth
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:8000/auth/google/callback

# Google Drive
DRIVE_TEMPLATE_COSTING_ID=...   # Google Sheets template file ID
DRIVE_ROOT_FOLDER_ID=...        # Root "Pitches" folder in Drive

# Optional
OPENROUTER_API_KEY=...          # if routing Claude via OpenRouter
```

---

## Project Structure

```
pitchos/
├── frontend/                   # Next.js 14
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx            # Dashboard
│   │   ├── outbound/page.tsx
│   │   ├── calendar/page.tsx
│   │   ├── pipeline/page.tsx
│   │   ├── revenue/page.tsx
│   │   └── resources/page.tsx
│   ├── components/
│   │   ├── ui/                 # shadcn components
│   │   ├── OutboundTable.tsx
│   │   ├── GanttChart.tsx
│   │   ├── RevenueChart.tsx
│   │   ├── PipelineBoard.tsx
│   │   └── ...
│   └── lib/
│       ├── api.ts              # Axios/fetch wrappers
│       └── types.ts
│
├── backend/                    # FastAPI
│   ├── main.py
│   ├── database.py
│   ├── models/
│   │   ├── outbound.py
│   │   ├── pipeline.py
│   │   ├── revenue.py
│   │   └── resources.py
│   ├── routers/
│   │   ├── outbounds.py
│   │   ├── pipeline.py
│   │   ├── revenue.py
│   │   ├── gmail.py
│   │   └── drive.py
│   ├── services/
│   │   ├── priority.py         # Priority scoring logic
│   │   ├── gmail_service.py    # Gmail API wrapper
│   │   ├── drive_service.py    # Google Drive API wrapper
│   │   ├── claude_service.py   # Anthropic API calls
│   │   └── revenue_service.py  # Monthly distribution + insights
│   └── alembic/                # DB migrations
│
└── docker-compose.yml          # PostgreSQL + pgAdmin
```

---

## Phase Rollout

### Phase 1 — Core (Build now)
- [ ] Full database schema + migrations
- [ ] All CRUD APIs
- [ ] Outbound Tracker UI (all fields, priority scoring, follow-up alerts)
- [ ] Revenue Projection (monthly distribution, insights panel, probability filter)
- [ ] Gantt + Monthly calendar
- [ ] Pitch Pipeline (stages, hours)
- [ ] Dashboard widgets
- [ ] Resources module

### Phase 2 — Google Integration
- [ ] Google OAuth flow
- [ ] Gmail enquiry pull + Claude extraction
- [ ] Google Drive folder + deck/costing creation
- [ ] Follow-up email drafting → Gmail compose redirect

### Phase 3 — Automation
- [ ] Background job (APScheduler or Celery) for periodic Gmail polling
- [ ] Webhook or cron for follow-up reminder emails
- [ ] Auto-update priority scores nightly

---

## Notes for the Builder
- All monetary values in MYR by default
- Priority score is recomputed on every save — never stored as stale
- Gmail integration requires the user to complete Google OAuth before any Gmail features activate — gate these behind an "Connect Gmail" prompt
- Google Drive folder structure: `Pitches / {Company} — {Title} — {YYYY-MM} / [Deck, Costing]`
- Claude API calls should be wrapped in try/except with graceful fallback (return raw thread if extraction fails)
- Use optimistic UI updates on the frontend for drag-and-drop Gantt changes
- All dates stored as UTC, displayed in Malaysia time (UTC+8)
