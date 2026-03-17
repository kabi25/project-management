// ============================================================
// frontend/lib/types.ts
// ============================================================
export type PitchStatus = "Lead" | "Contacted" | "Proposal Sent" | "Negotiation" | "Won" | "Lost"
export type PriorityLevel = "High" | "Medium" | "Low"
export type PipelineStatus = "Active" | "Won" | "Lost" | "On Hold"
export type StageStatus = "Pending" | "In Progress" | "Done" | "Skipped"
export type Probability = 25 | 50 | 75 | 100

export interface Outbound {
  id: string
  company_name: string
  pitch_title?: string
  contact_name?: string
  contact_email?: string
  contact_phone?: string
  pic_name?: string
  pic_email?: string
  pic_phone?: string
  pitch_type?: string
  pitch_value?: number
  currency: string
  start_date?: string
  submission_date?: string
  expected_close_date?: string
  status: PitchStatus
  last_contacted_date?: string
  followup_alert_days: number
  effort_score: number
  strategic_score: number
  reputation_score: number
  gut_score: number
  priority_level?: PriorityLevel
  priority_points?: number
  notes?: string
  gmail_thread_id?: string
  drive_folder_id?: string
  drive_deck_id?: string
  drive_costing_id?: string
  source: string
  created_at: string
  updated_at: string
}

export interface Resource {
  id: string
  name: string
  role?: string
  email?: string
}

export interface HourEntry {
  id: string
  stage_id: string
  resource_id?: string
  hours: number
  date: string
  note?: string
  resource?: Resource
}

export interface PitchStage {
  id: string
  pitch_id: string
  name: string
  status: StageStatus
  start_date?: string
  end_date?: string
  sort_order: number
  entries: HourEntry[]
}

export interface PitchPipeline {
  id: string
  outbound_id?: string
  client: string
  status: PipelineStatus
  color: string
  created_at: string
  stages: PitchStage[]
}

export interface RevenuePitch {
  id: string
  outbound_id?: string
  name: string
  client?: string
  pitch_value?: number
  cost_estimate?: number
  start_month?: string
  end_month?: string
  probability: Probability
  created_at: string
}

export interface MonthlyProjection {
  month: number
  value: number
}

export interface RevenueInsights {
  annual_weighted:  number
  annual_best_case: number
  avg_monthly:      number
  peak_month:       number | null
  dry_months:       number[]
  win_rate_pct:     number
  avg_deal_size:    number
  profitability:    { name: string; client: string; margin_pct: number }[]
}

export interface ProjectionResponse {
  year:     number
  months:   MonthlyProjection[]
  insights: RevenueInsights
}


// ============================================================
// frontend/lib/api.ts
// ============================================================
const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"

async function req<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`API error ${res.status}: ${err}`)
  }
  if (res.status === 204) return undefined as T
  return res.json()
}

// ── Outbounds ──────────────────────────────────────────────
export const outboundsApi = {
  list:   ()              => req<Outbound[]>("/api/outbounds/"),
  get:    (id: string)    => req<Outbound>(`/api/outbounds/${id}`),
  create: (body: Partial<Outbound>) => req<Outbound>("/api/outbounds/", { method: "POST", body: JSON.stringify(body) }),
  update: (id: string, body: Partial<Outbound>) => req<Outbound>(`/api/outbounds/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  delete: (id: string)    => req<void>(`/api/outbounds/${id}`, { method: "DELETE" }),
}

// ── Pipeline ───────────────────────────────────────────────
export const pipelineApi = {
  list:        ()                           => req<PitchPipeline[]>("/api/pipeline/"),
  create:      (body: { client: string; outbound_id?: string }) => req<PitchPipeline>("/api/pipeline/", { method: "POST", body: JSON.stringify(body) }),
  update:      (id: string, body: Partial<PitchPipeline>)       => req<PitchPipeline>(`/api/pipeline/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  delete:      (id: string)                 => req<void>(`/api/pipeline/${id}`, { method: "DELETE" }),
  updateStage: (id: string, body: Partial<PitchStage>) => req<PitchStage>(`/api/pipeline/stages/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  logHours:    (body: { stage_id: string; resource_id?: string; hours: number; date: string; note?: string }) =>
                req<HourEntry>("/api/pipeline/hours", { method: "POST", body: JSON.stringify(body) }),
  deleteHours: (id: string) => req<void>(`/api/pipeline/hours/${id}`, { method: "DELETE" }),
}

// ── Resources ──────────────────────────────────────────────
export const resourcesApi = {
  list:   ()              => req<Resource[]>("/api/resources/"),
  create: (body: Partial<Resource>) => req<Resource>("/api/resources/", { method: "POST", body: JSON.stringify(body) }),
  delete: (id: string)    => req<void>(`/api/resources/${id}`, { method: "DELETE" }),
}

// ── Revenue ────────────────────────────────────────────────
export const revenueApi = {
  listPitches:   ()              => req<RevenuePitch[]>("/api/revenue/pitches"),
  createPitch:   (body: Partial<RevenuePitch>) => req<RevenuePitch>("/api/revenue/pitches", { method: "POST", body: JSON.stringify(body) }),
  updatePitch:   (id: string, body: Partial<RevenuePitch>) => req<RevenuePitch>(`/api/revenue/pitches/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deletePitch:   (id: string)    => req<void>(`/api/revenue/pitches/${id}`, { method: "DELETE" }),
  getProjection: (probFilter = 0, year?: number) =>
    req<ProjectionResponse>(`/api/revenue/projection?prob_filter=${probFilter}${year ? `&year=${year}` : ""}`),
}


// ============================================================
// frontend/app/layout.tsx
// ============================================================
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import Sidebar from "@/components/Sidebar"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "PitchOS",
  description: "Pitch lifecycle management for agencies",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} bg-slate-950 text-white min-h-screen`}>
        <div className="flex h-screen overflow-hidden">
          <Sidebar />
          <main className="flex-1 overflow-y-auto p-6">
            {children}
          </main>
        </div>
      </body>
    </html>
  )
}


// ============================================================
// frontend/components/Sidebar.tsx
// ============================================================
"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"

const NAV = [
  { href: "/",          label: "Dashboard",          icon: "⬛" },
  { href: "/outbound",  label: "Outbound Tracker",   icon: "📋" },
  { href: "/calendar",  label: "Calendar",            icon: "📅" },
  { href: "/pipeline",  label: "Pitch Pipeline",      icon: "🔄" },
  { href: "/revenue",   label: "Revenue Projection",  icon: "📈" },
  { href: "/resources", label: "Resources",           icon: "👥" },
]

export default function Sidebar() {
  const path = usePathname()
  return (
    <aside className="w-56 flex-shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col">
      <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-800">
        <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center font-bold text-sm">P</div>
        <span className="font-bold text-lg text-white">PitchOS</span>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV.map(n => (
          <Link key={n.href} href={n.href}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all
              ${path === n.href
                ? "bg-teal-600 text-white"
                : "text-slate-400 hover:text-white hover:bg-slate-800"}`}>
            <span>{n.icon}</span>
            {n.label}
          </Link>
        ))}
      </nav>
      <div className="px-5 py-4 border-t border-slate-800 text-xs text-slate-600">
        PitchOS v1.0 · Mindflux
      </div>
    </aside>
  )
}


// ============================================================
// frontend/app/page.tsx  (Dashboard — placeholder)
// ============================================================
export default function DashboardPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-6">Dashboard</h1>
      <p className="text-slate-400">Widgets load here — connect to /api/outbounds and /api/revenue/projection.</p>
    </div>
  )
}


// ============================================================
// frontend/.env.local
// ============================================================
// NEXT_PUBLIC_API_URL=http://localhost:8000


// ============================================================
// backend/.env
// ============================================================
// DATABASE_URL=postgresql://pitchos:pitchos_secret@localhost:5432/pitchos
// SECRET_KEY=change-me-in-production
// ANTHROPIC_API_KEY=sk-ant-...
// GOOGLE_CLIENT_ID=
// GOOGLE_CLIENT_SECRET=
// GOOGLE_REDIRECT_URI=http://localhost:8000/auth/google/callback
// DRIVE_TEMPLATE_COSTING_ID=
// DRIVE_ROOT_FOLDER_ID=
// FRONTEND_URL=http://localhost:3000


// ============================================================
// backend/Dockerfile
// ============================================================
// FROM python:3.11-slim
// WORKDIR /app
// COPY requirements.txt .
// RUN pip install --no-cache-dir -r requirements.txt
// COPY . .
// CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]


// ============================================================
// backend/requirements.txt
// ============================================================
// fastapi==0.111.0
// uvicorn[standard]==0.29.0
// sqlalchemy==2.0.30
// psycopg2-binary==2.9.9
// alembic==1.13.1
// pydantic==2.7.1
// python-dateutil==2.9.0
// python-dotenv==1.0.1
// httpx==0.27.0
// anthropic==0.28.0
// google-auth==2.29.0
// google-auth-oauthlib==1.2.0
// google-api-python-client==2.130.0
