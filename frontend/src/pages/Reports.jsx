import { Download, FileText } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../components/Alert'
import { Badge, Button, Card, EmptyState, PageHeader, Spinner, buttonClasses } from '../components/ui'
import useDatasets from '../hooks/useDatasets'
import { getErrorMessage } from '../services/authService'
import { downloadReport } from '../services/dataService'
import { formatDate, formatNumber, scoreColor, scoreLabel } from '../utils/format'

export default function Reports() {
  const { datasets, loading, error: loadError } = useDatasets()
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const get = async (id, kind) => {
    setBusy(`${id}-${kind}`)
    setError('')
    try {
      await downloadReport(id, kind)
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <PageHeader title="Reports" subtitle="Download a full data quality report for any dataset as PDF or CSV." />
      {(error || loadError) && <div className="mb-6"><Alert>{error || loadError}</Alert></div>}

      {loading ? (
        <Spinner />
      ) : datasets.length === 0 ? (
        <EmptyState icon={FileText} title="No reports yet" text="Upload a dataset to generate a report." action={<Link to="/datasets" className={buttonClasses('primary')}>Upload dataset</Link>} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Dataset</th>
                  <th className="px-3 py-3 font-medium">Source</th>
                  <th className="px-3 py-3 font-medium">Rows</th>
                  <th className="px-3 py-3 font-medium">Quality</th>
                  <th className="px-3 py-3 font-medium">Created</th>
                  <th className="px-5 py-3 text-right font-medium">Download</th>
                </tr>
              </thead>
              <tbody>
                {datasets.map((d) => (
                  <tr key={d.id} className="border-b border-white/5 last:border-0 hover:bg-white/[0.03]">
                    <td className="px-5 py-3.5 font-medium text-white">{d.name}</td>
                    <td className="px-3 py-3.5"><Badge kind={d.source} /></td>
                    <td className="px-3 py-3.5 text-slate-300">{formatNumber(d.row_count)}</td>
                    <td className="px-3 py-3.5 font-semibold" style={{ color: scoreColor(d.quality_score) }}>{d.quality_score ?? '–'} · {scoreLabel(d.quality_score)}</td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-slate-400">{formatDate(d.created_at)}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" loading={busy === `${d.id}-pdf`} onClick={() => get(d.id, 'pdf')}><Download className="h-4 w-4" /> PDF</Button>
                        <Button variant="secondary" loading={busy === `${d.id}-csv`} onClick={() => get(d.id, 'csv')}><Download className="h-4 w-4" /> CSV</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  )
}