import { revenueApi } from "@/lib/api"
import type { ProjectionResponse } from "@/lib/types"

export default async function RevenuePage() {
  const projection = (await revenueApi.getProjection(0)) as ProjectionResponse

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Revenue Projection</h1>

      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>
        <div className="rounded-xl bg-slate-800 border border-teal-700 p-4">
          <div className="text-xs text-slate-400 mb-1">Projected Annual Revenue ({projection.year})</div>
          <div className="text-2xl font-bold text-teal-400">
            RM{" "}
            {projection.insights.annual_weighted.toLocaleString("en-MY", {
              maximumFractionDigits: 0,
            })}
          </div>
        </div>
        <div className="rounded-xl bg-slate-800 border border-slate-700 p-4">
          <div className="text-xs text-slate-400 mb-1">Avg Monthly</div>
          <div className="text-xl font-bold text-white">
            RM{" "}
            {projection.insights.avg_monthly.toLocaleString("en-MY", {
              maximumFractionDigits: 0,
            })}
          </div>
        </div>
        <div className="rounded-xl bg-slate-800 border border-slate-700 p-4">
          <div className="text-xs text-slate-400 mb-1">Best-case Annual</div>
          <div className="text-xl font-bold text-white">
            RM{" "}
            {projection.insights.annual_best_case.toLocaleString("en-MY", {
              maximumFractionDigits: 0,
            })}
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-slate-800 border border-slate-700 p-4">
        <div className="text-sm font-semibold text-slate-200 mb-4">
          Monthly Projection — {projection.year}
        </div>
        <div className="flex items-end gap-2 h-40">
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

