import { outboundsApi } from "@/lib/api"
import type { ProjectionResponse } from "@/lib/types"
import { revenueApi } from "@/lib/api"

async function getData() {
  const [outbounds, projection] = await Promise.all([
    outboundsApi.list() as Promise<any[]>,
    revenueApi.getProjection(0) as Promise<ProjectionResponse>,
  ])
  const active = outbounds.filter((o) => !["Won", "Lost"].includes(o.status)).length
  const won = outbounds.filter((o) => o.status === "Won").length
  const pipelineValue = outbounds
    .filter((o) => !["Won", "Lost"].includes(o.status))
    .reduce((s, o) => s + Number(o.pitch_value || 0), 0)
  return { active, won, pipelineValue, projection }
}

export default async function DashboardPage() {
  const { active, won, pipelineValue, projection } = await getData()
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Dashboard</h1>
      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>
        <div className="rounded-xl bg-slate-800 border border-slate-700 p-4">
          <div className="text-xs text-slate-400 mb-1">Active Pitches</div>
          <div className="text-2xl font-bold text-teal-400">{active}</div>
        </div>
        <div className="rounded-xl bg-slate-800 border border-slate-700 p-4">
          <div className="text-xs text-slate-400 mb-1">Pipeline Value (RM)</div>
          <div className="text-2xl font-bold text-emerald-400">
            {pipelineValue.toLocaleString("en-MY", { maximumFractionDigits: 0 })}
          </div>
        </div>
        <div className="rounded-xl bg-slate-800 border border-slate-700 p-4">
          <div className="text-xs text-slate-400 mb-1">Won</div>
          <div className="text-2xl font-bold text-green-400">{won}</div>
        </div>
      </div>

      <div className="rounded-xl bg-slate-800 border border-slate-700 p-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-sm font-semibold text-slate-200">
              Monthly Revenue Projection — {projection.year}
            </div>
            <div className="text-xs text-slate-400">
              Projected annual revenue:{" "}
              <span className="text-teal-400 font-semibold">
                RM{" "}
                {projection.insights.annual_weighted.toLocaleString("en-MY", {
                  maximumFractionDigits: 0,
                })}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-end gap-2 h-36">
          {projection.months.map((m) => (
            <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
              <div className="text-[10px] text-teal-400 font-semibold">
                {m.value > 0
                  ? m.value.toLocaleString("en-MY", { maximumFractionDigits: 0 })
                  : ""}
              </div>
              <div
                className="w-full rounded-t-sm bg-teal-600"
                style={{
                  height:
                    projection.months.length > 0
                      ? `${Math.max(
                          (m.value /
                            Math.max(...projection.months.map((x) => x.value), 1)) *
                            100,
                          4,
                        )}%`
                      : "4%",
                }}
              />
              <div className="text-xs text-slate-500">
                {["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][
                  m.month - 1
                ]}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

