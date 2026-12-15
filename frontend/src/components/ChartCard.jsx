import { Trash2 } from 'lucide-react'
import ChartRenderer from './ChartRenderer'

function subtitle(chart) {
  if (chart.type === 'histogram') return `Number of rows in each ${chart.x_label} range`
  if (chart.type === 'scatter') return `${chart.y_label} vs ${chart.x_label}`
  return `${chart.y_label} by ${chart.x_label}`
}

export default function ChartCard({ chart, exporting = false, onRemove, onRename }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0b0f1c] p-5">
      <div className="mb-1 flex items-start justify-between gap-3">
        {exporting ? (
          <p className="text-sm font-semibold text-white">{chart.title}</p>
        ) : (
          <input
            value={chart.title || ''}
            onChange={(e) => onRename(chart.id, e.target.value)}
            maxLength={150}
            aria-label="Chart title"
            className="w-full rounded-lg bg-transparent px-1 py-0.5 text-sm font-semibold text-white outline-none hover:bg-white/5 focus:bg-white/5 focus:ring-2 focus:ring-indigo-500/40"
          />
        )}
        {!exporting && (
          <button
            type="button"
            onClick={() => onRemove(chart.id)}
            className="shrink-0 rounded-lg p-1.5 text-red-400 transition hover:bg-red-500/10"
            aria-label="Remove chart"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
      <p className="mb-3 px-1 text-xs text-slate-500">{subtitle(chart)}</p>
      <ChartRenderer type={chart.type} data={chart.data} xLabel={chart.x_label} yLabel={chart.y_label} />
    </div>
  )
}