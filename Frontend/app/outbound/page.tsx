"use client"

import { useEffect, useState } from "react"
import { outboundsApi } from "@/lib/api"
import type { Outbound } from "@/lib/types"

export default function OutboundPage() {
  const [rows, setRows] = useState<Outbound[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const data = (await outboundsApi.list()) as Outbound[]
        if (!cancelled) {
          setRows(data)
          setLoading(false)
        }
      } catch (e: any) {
        if (!cancelled) {
          setError(e?.message ?? "Failed to load")
          setLoading(false)
        }
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-white">Outbound Tracker</h1>
        <span className="text-xs text-slate-500">
          Read-only slice wired to `/api/outbounds` (CRUD UI can be layered on next).
        </span>
      </div>

      {loading && <div className="text-slate-400 text-sm">Loading…</div>}
      {error && <div className="text-red-400 text-sm mb-3">{error}</div>}

      {!loading && rows.length === 0 && (
        <div className="text-slate-500 text-sm">No outbounds yet. Insert rows via API or DB to see them here.</div>
      )}

      {rows.length > 0 && (
        <div className="rounded-xl border border-slate-700 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-800 text-slate-400 text-xs uppercase">
                <th className="px-3 py-2 text-left">Company</th>
                <th className="px-3 py-2 text-left">Pitch Title</th>
                <th className="px-3 py-2 text-left">Value (RM)</th>
                <th className="px-3 py-2 text-left">Submission</th>
                <th className="px-3 py-2 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id} className="border-t border-slate-700 hover:bg-slate-800/50">
                  <td className="px-3 py-2 text-slate-100">{o.company_name}</td>
                  <td className="px-3 py-2 text-slate-300">{o.pitch_title ?? "—"}</td>
                  <td className="px-3 py-2 text-teal-400 font-semibold">
                    {o.pitch_value != null
                      ? Number(o.pitch_value).toLocaleString("en-MY", { maximumFractionDigits: 0 })
                      : "—"}
                  </td>
                  <td className="px-3 py-2 text-slate-300">
                    {o.submission_date ? new Date(o.submission_date).toLocaleDateString("en-MY") : "—"}
                  </td>
                  <td className="px-3 py-2 text-slate-200 text-xs">{o.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

