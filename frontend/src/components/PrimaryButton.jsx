import { LoaderCircle } from 'lucide-react'

export default function PrimaryButton({ loading = false, loadingText = 'Please wait…', children, ...props }) {
  return (
    <button
      {...props}
      disabled={loading || props.disabled}
      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 via-indigo-500 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-[0_0_28px_rgba(99,102,241,0.45)] transition hover:shadow-[0_0_38px_rgba(99,102,241,0.7)] focus:outline-none focus:ring-4 focus:ring-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-70"
    >
      {loading && <LoaderCircle className="h-4 w-4 animate-spin" />}
      {loading ? loadingText : children}
    </button>
  )
}