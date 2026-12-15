import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getErrorMessage } from '../services/authService'
import { getPreview } from '../services/dataService'
import Alert from './Alert'
import { Spinner } from './ui'

export default function DataPreviewModal({ dataset, onClose }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getPreview(dataset.id, 50)
      .then(setData)
      .catch((e) => setError(getErrorMessage(e)))
  }, [dataset.id])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="flex max-h-[85vh] w-full max-w-5xl flex-col rounded-2xl border border-white/10 bg-[#0a0e1a] shadow-[0_0_60px_rgba(79,70,229,0.25)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <p className="text-base font-semibold text-white">{dataset.name}</p>
            {data && (
              <p className="text-xs text-slate-400">
                Showing first {data.rows.length} of {data.total_rows.toLocaleString()} rows
              </p>
            )}
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-auto p-5">
          {error && <Alert>{error}</Alert>}
          {!data && !error && <Spinner />}
          {data && (
            <table className="min-w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#0a0e1a]">
                <tr>
                  {data.columns.map((c) => (
                    <th key={c} className="whitespace-nowrap border-b border-white/10 px-3 py-2 font-semibold text-sky-300">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row, i) => (
                  <tr key={i} className="border-b border-white/5 hover:bg-white/[0.03]">
                    {data.columns.map((c) => (
                      <td key={c} className="whitespace-nowrap px-3 py-2 text-slate-300">
                        {row[c] === null || row[c] === undefined ? <span className="text-slate-600">null</span> : String(row[c])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}