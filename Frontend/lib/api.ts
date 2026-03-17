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

export const outboundsApi = {
  list: () => req("/api/outbounds/"),
  create: (body: unknown) => req("/api/outbounds/", { method: "POST", body: JSON.stringify(body) }),
  update: (id: string, body: unknown) => req(`/api/outbounds/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  delete: (id: string) => req(`/api/outbounds/${id}`, { method: "DELETE" }),
}

export const revenueApi = {
  getProjection: (probFilter = 0, year?: number) =>
    req(`/api/revenue/projection?prob_filter=${probFilter}${year ? `&year=${year}` : ""}`),
}

