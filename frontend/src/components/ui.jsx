import { LoaderCircle } from 'lucide-react'

export const inputClass =
  'w-full rounded-xl border border-white/10 bg-[#0b0f1c] px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/25'

export const buttonClasses = (variant = 'primary') => {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-60'
  const variants = {
    primary:
      'bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-600 text-white shadow-[0_0_22px_rgba(99,102,241,0.4)] hover:shadow-[0_0_30px_rgba(99,102,241,0.65)]',
    secondary: 'border border-white/10 bg-white/5 text-white hover:bg-white/10',
    danger: 'border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20',
  }
  return `${base} ${variants[variant]}`
}

export function Button({ variant = 'primary', loading = false, className = '', children, ...props }) {
  return (
    <button {...props} disabled={loading || props.disabled} className={`${buttonClasses(variant)} ${className}`}>
      {loading && <LoaderCircle className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  )
}

export function Card({ className = '', children }) {
  return <div className={`rounded-2xl border border-white/10 bg-white/[0.04] ${className}`}>{children}</div>
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <LoaderCircle className="h-7 w-7 animate-spin text-indigo-400" />
    </div>
  )
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/15 px-6 py-14 text-center">
      {Icon && (
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-300 shadow-[0_0_24px_rgba(99,102,241,0.25)]">
          <Icon className="h-6 w-6" />
        </span>
      )}
      <p className="text-base font-semibold text-white">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-400">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

const BADGES = {
  success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  failed: 'border-red-500/30 bg-red-500/10 text-red-300',
  running: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  upload: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
  cleaned: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
  pipeline: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300',
  high: 'border-red-500/30 bg-red-500/10 text-red-300',
  medium: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  low: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
}

export function Badge({ kind, children }) {
  return (
    <span
      className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
        BADGES[kind] || 'border-white/10 bg-white/5 text-slate-300'
      }`}
    >
      {children ?? kind}
    </span>
  )
}