"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

const NAV = [
  { href: "/", label: "Dashboard", icon: "⬛" },
  { href: "/outbound", label: "Outbound Tracker", icon: "📋" },
  { href: "/calendar", label: "Calendar", icon: "📅" },
  { href: "/pipeline", label: "Pitch Pipeline", icon: "🔄" },
  { href: "/revenue", label: "Revenue Projection", icon: "📈" },
  { href: "/resources", label: "Resources", icon: "👥" },
]

export default function Sidebar() {
  const path = usePathname()
  return (
    <aside className="w-56 flex-shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col">
      <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-800">
        <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center font-bold text-sm">
          P
        </div>
        <span className="font-bold text-lg text-white">PitchOS</span>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all
              ${path === n.href ? "bg-teal-600 text-white" : "text-slate-400 hover:text-white hover:bg-slate-800"}`}
          >
            <span>{n.icon}</span>
            {n.label}
          </Link>
        ))}
      </nav>
      <div className="px-5 py-4 border-t border-slate-800 text-xs text-slate-600">
        PitchOS v1.0
      </div>
    </aside>
  )
}

