import { Gauge, ShieldCheck, Workflow } from 'lucide-react'
import Logo from './Logo'

const features = [
  { icon: Gauge, title: 'Data quality scoring', text: 'Profile datasets and surface missing values, duplicates and anomalies.' },
  { icon: Workflow, title: 'Pipeline management', text: 'Build, run and monitor cleaning pipelines in one place.' },
  { icon: ShieldCheck, title: 'Secure by design', text: 'Hashed credentials and signed, short-lived sessions.' },
]

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen bg-[#05070d] lg:grid lg:grid-cols-[1.1fr_1fr]">
      {/* Left brand panel */}
      <aside className="relative hidden overflow-hidden border-r border-white/10 p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="bg-grid pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute -left-24 top-1/4 h-96 w-96 rounded-full bg-blue-600/30 blur-[120px]" />
        <div className="pointer-events-none absolute -bottom-20 right-0 h-96 w-96 rounded-full bg-violet-600/30 blur-[120px]" />

        <div className="relative">
          <Logo />
        </div>

        <div className="relative max-w-lg">
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-200">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_10px_#38bdf8]" />
            Data quality platform
          </span>
          <h2 className="mt-5 text-5xl font-extrabold leading-[1.1] tracking-tight text-white">
            Trust your data
            <span className="glow-text block">before it moves.</span>
          </h2>
          <p className="mt-5 text-base text-slate-400">
            One workspace to assess data quality, clean datasets and manage the pipelines that depend on them.
          </p>

          <ul className="mt-10 space-y-5">
            {features.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-sky-400 shadow-[0_0_18px_rgba(56,189,248,0.18)]">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="text-sm text-slate-400">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-500">© {new Date().getFullYear()} DataPulse</p>
      </aside>

      {/* Form panel */}
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 sm:px-8">
        <div className="pointer-events-none absolute right-0 top-0 h-72 w-72 rounded-full bg-indigo-600/20 blur-[110px] lg:hidden" />
        <div className="relative w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 shadow-[0_0_60px_rgba(79,70,229,0.18)] backdrop-blur-xl sm:p-8">
            <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
            <p className="mt-1.5 text-sm text-slate-400">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
          {footer && <div className="mt-6 text-center text-sm text-slate-400">{footer}</div>}
        </div>
      </main>
    </div>
  )
}