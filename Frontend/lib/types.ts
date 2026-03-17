export type PitchStatus = "Lead" | "Contacted" | "Proposal Sent" | "Negotiation" | "Won" | "Lost"
export type PriorityLevel = "High" | "Medium" | "Low"
export type PipelineStatus = "Active" | "Won" | "Lost" | "On Hold"
export type StageStatus = "Pending" | "In Progress" | "Done" | "Skipped"
export type Probability = 25 | 50 | 75 | 100

export interface Outbound {
  id: string
  company_name: string
  pitch_title?: string | null

  contact_name?: string | null
  contact_email?: string | null
  contact_phone?: string | null

  pic_name?: string | null
  pic_email?: string | null
  pic_phone?: string | null

  pitch_type?: string | null
  pitch_value?: number | null
  currency: string

  start_date?: string | null
  submission_date?: string | null
  expected_close_date?: string | null

  status: PitchStatus
  last_contacted_date?: string | null
  followup_alert_days: number

  effort_score: number
  strategic_score: number
  reputation_score: number
  gut_score: number

  priority_level?: PriorityLevel | null
  priority_points?: number | null

  notes?: string | null
  gmail_thread_id?: string | null
  drive_folder_id?: string | null
  drive_deck_id?: string | null
  drive_costing_id?: string | null
  source: string

  created_at: string
  updated_at: string
}

export interface MonthlyProjection {
  month: number
  value: number
}

export interface RevenueInsights {
  annual_weighted: number
  annual_best_case: number
  avg_monthly: number
  peak_month: number | null
  dry_months: number[]
  win_rate_pct: number
  avg_deal_size: number
  profitability: { name: string; client: string; margin_pct: number }[]
}

export interface ProjectionResponse {
  year: number
  months: MonthlyProjection[]
  insights: RevenueInsights
}

