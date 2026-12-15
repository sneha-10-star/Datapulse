import { Activity } from 'lucide-react'

export default function Logo({ showTagline = true }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 via-indigo-500 to-violet-600 text-white shadow-[0_0_24px_rgba(99,102,241,0.65)]">
        <Activity className="h-5 w-5" />
      </div>
      <div className="leading-tight">
        <p className="text-lg font-extrabold tracking-tight text-white">DataPulse</p>
        {showTagline && (
          <p className="text-xs text-slate-400">Intelligent Data Quality &amp; Pipeline Management</p>
        )}
      </div>
    </div>
  )
}