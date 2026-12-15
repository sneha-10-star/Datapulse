import { Database, Download, RefreshCw, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Alert from '../components/Alert'
import DatasetSelect from '../components/DatasetSelect'
import ScoreRing from '../components/ScoreRing'
import { Badge, Button, Card, EmptyState, PageHeader, Spinner, buttonClasses } from '../components/ui'
import useDatasets from '../hooks/useDatasets'
import { getErrorMessage } from '../services/authService'
import { downloadReport, getQuality, reanalyzeDataset } from '../services/dataService'
import { formatDate, formatNumber, scoreColor } from '../utils/format'

function Dimension({ label, value, weight }) {
  const color = scoreColor(value)
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-sm">
        <span className="text-slate-300">{label} <span className="text-xs text-slate-500">({weight})</span></span>
        <span className="font-semibold" style={{ color }}>{value}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${value}%`, background: color, boxShadow: `0 0 10px ${color}` }} />
      </div>
    </div>
  )
}

function Metric({ label, value, sub }) {
  return (
    <div className="rounded-xl border border-white/10 bg-[#0b0f1c] p-4">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 text-xl font-bold text-white">{value}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  )
}

export default function Quality() {
  const { datasetId } = useParams()
  const navigate = useNavigate()
  const { datasets, loading: listLoading } = useDatasets()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!datasetId && datasets.length > 0) navigate(`/quality/${datasets[0].id}`, { replace: true })
  }, [datasetId, datasets, navigate])

  useEffect(() => {
    if (!datasetId) return
    setLoading(true)
    setError('')
    getQuality(datasetId)
      .then(setData)
      .catch((e) => { setData(null); setError(getErrorMessage(e)) })
      .finally(() => setLoading(false))
  }, [datasetId])

  const run = async (key, fn) => {
    setBusy(key)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  if (listLoading) return <Spinner />
  if (datasets.length === 0) {
    return (
      <>
        <PageHeader title="Data Quality" subtitle="Profile a dataset and find problems before they spread." />
        <EmptyState icon={Database} title="No datasets to analyse" text="Upload a dataset first." action={<Link to="/datasets" className={buttonClasses('primary')}>Upload dataset</Link>} />
      </>
    )
  }

  const report = data?.report
  const missingChart = report
    ? report.columns.filter((c) => c.missing_pct > 0).sort((a, b) => b.missing_pct - a.missing_pct).slice(0, 12).map((c) => ({ name: c.name.length > 12 ? `${c.name.slice(0, 11)}…` : c.name, missing: c.missing_pct }))
    : []

  return (
    <>
      <PageHeader
        title="Data Quality"
        subtitle="Completeness, uniqueness, validity and consistency of your data."
        action={<DatasetSelect datasets={datasets} value={datasetId} onChange={(id) => navigate(`/quality/${id}`)} />}
      />
      {error && <div className="mb-6"><Alert>{error}</Alert></div>}
      {loading && <Spinner />}

      {report && !loading && (
        <div className="space-y-6">
          <Card className="flex flex-col gap-8 p-6 lg:flex-row lg:items-center">
            <ScoreRing score={report.score} />
            <div className="flex-1">
              <p className="text-lg font-bold text-white">{data.dataset.name}</p>
              <p className="text-sm text-slate-400">Analysed {formatDate(data.analyzed_at)}</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <Dimension label="Completeness" weight="40%" value={report.dimensions.completeness} />
                <Dimension label="Uniqueness" weight="25%" value={report.dimensions.uniqueness} />
                <Dimension label="Validity" weight="20%" value={report.dimensions.validity} />
                <Dimension label="Consistency" weight="15%" value={report.dimensions.consistency} />
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button variant="secondary" loading={busy === 'again'} onClick={() => run('again', async () => setData(await reanalyzeDataset(datasetId)))}>
                  <RefreshCw className="h-4 w-4" /> Re-analyse
                </Button>
                <Link to={`/cleaning/${datasetId}`} className={buttonClasses('primary')}><Sparkles className="h-4 w-4" /> Clean this dataset</Link>
                <Button variant="secondary" loading={busy === 'pdf'} onClick={() => run('pdf', () => downloadReport(datasetId, 'pdf'))}><Download className="h-4 w-4" /> PDF</Button>
                <Button variant="secondary" loading={busy === 'csv'} onClick={() => run('csv', () => downloadReport(datasetId, 'csv'))}><Download className="h-4 w-4" /> CSV</Button>
              </div>
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Rows" value={formatNumber(report.summary.rows)} sub={`${report.summary.columns} columns`} />
            <Metric label="Missing cells" value={formatNumber(report.summary.missing_cells)} sub={`${report.summary.missing_pct}% of all cells`} />
            <Metric label="Duplicate rows" value={formatNumber(report.summary.duplicate_rows)} sub={`${report.summary.duplicate_pct}% of rows`} />
            <Metric label="Outlier values" value={formatNumber(report.summary.outlier_cells)} sub={`${report.summary.whitespace_issues} whitespace issues`} />
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="p-5 lg:col-span-2">
              <p className="text-sm font-semibold text-white">Missing values by column (%)</p>
              {missingChart.length === 0 ? (
                <p className="mt-6 text-sm text-emerald-400">No missing values found.</p>
              ) : (
                <div className="mt-4 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={missingChart} layout="vertical" margin={{ left: 8 }}>
                      <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
                      <XAxis type="number" domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={80} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{ fill: 'rgba(255,255,255,0.04)' }} contentStyle={{ background: '#0a0e1a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, color: '#fff' }} />
                      <Bar dataKey="missing" fill="#818cf8" radius={[0, 8, 8, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card className="p-5 lg:col-span-3">
              <p className="text-sm font-semibold text-white">Issues and recommendations ({report.issues.length})</p>
              {report.issues.length === 0 ? (
                <p className="mt-6 text-sm text-emerald-400">No issues found. This dataset looks clean.</p>
              ) : (
                <ul className="mt-4 max-h-64 space-y-2.5 overflow-y-auto pr-1">
                  {report.issues.map((issue, i) => (
                    <li key={i} className="rounded-xl border border-white/10 bg-[#0b0f1c] p-3.5">
                      <div className="flex items-center gap-2">
                        <Badge kind={issue.severity} />
                        <span className="text-sm font-semibold text-white">{issue.column || 'All rows'}</span>
                      </div>
                      <p className="mt-1.5 text-sm text-slate-300">{issue.message}</p>
                      <p className="text-xs text-sky-300">Suggestion: {issue.suggestion}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card className="overflow-hidden">
            <p className="border-b border-white/10 px-5 py-4 text-sm font-semibold text-white">Column profile</p>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Column</th>
                    <th className="px-3 py-3 font-medium">Type</th>
                    <th className="px-3 py-3 font-medium">Missing</th>
                    <th className="px-3 py-3 font-medium">Unique</th>
                    <th className="px-5 py-3 font-medium">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {report.columns.map((c) => (
                    <tr key={c.name} className="border-t border-white/5">
                      <td className="px-5 py-3 font-medium text-white">{c.name}</td>
                      <td className="px-3 py-3"><Badge kind={c.type === 'numeric' ? 'upload' : 'cleaned'}>{c.type}</Badge></td>
                      <td className="px-3 py-3 text-slate-300">{c.missing} ({c.missing_pct}%)</td>
                      <td className="px-3 py-3 text-slate-300">{formatNumber(c.unique)}</td>
                      <td className="px-5 py-3 text-xs text-slate-400">
                        {c.type === 'numeric'
                          ? `min ${c.min ?? '–'} · max ${c.max ?? '–'} · mean ${c.mean ?? '–'} · outliers ${c.outliers}`
                          : c.type === 'text'
                            ? `top: ${(c.top_values || []).slice(0, 3).map((t) => t.value).join(', ') || '–'}${c.whitespace_issues ? ` · ${c.whitespace_issues} with extra spaces` : ''}`
                            : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </>
  )
}