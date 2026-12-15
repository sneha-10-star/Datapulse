import { CircleAlert } from 'lucide-react'

export default function InputField({ id, label, icon: Icon, error, rightSlot, ...inputProps }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-200">
        {label}
      </label>
      <div className="relative">
        {Icon && (
          <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500" />
        )}
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`w-full rounded-xl border bg-[#0b0f1c] py-2.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:ring-4 ${
            Icon ? 'pl-11' : 'pl-4'
          } ${rightSlot ? 'pr-11' : 'pr-4'} ${
            error
              ? 'border-red-500/60 focus:border-red-400 focus:ring-red-500/20'
              : 'border-white/10 focus:border-indigo-400 focus:ring-indigo-500/25'
          }`}
          {...inputProps}
        />
        {rightSlot && <div className="absolute right-2 top-1/2 -translate-y-1/2">{rightSlot}</div>}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 flex items-center gap-1 text-xs text-red-400">
          <CircleAlert className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  )
}