import { Database, Gauge, Upload, Workflow } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Alert from '../components/Alert'
import { Badge, Card, EmptyState, PageHeader, Spinner, buttonClasses } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { getErrorMessage } from '../services/authService'
import { getDashboardSummary } from '../services/dataService'
import { formatDate, formatNumber, scoreColor } from '../utils/format'

function Stat({ icon: Icon, label, value, hint, color = '#818cf8' }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{label}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/5" style={{ color, boxShadow: `0 0 18px ${color}33` }}>
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-extrabold tracking-tight text-white">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </Card>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getDashboardSummary()
      .then(setData)
      .catch((e) => setError(getErrorMessage(e)))
  }, [])

  if (error) return <Alert>{error}</Alert>
  if (!data) return <Spinner />

  const chart = [...data.recent_datasets]
    .reverse()
    .filter((d) => d.quality_score != null)
    .map((d) => ({ name: d.name.length > 14 ? `${d.name.slice(0, 13)}…` : d.name, score: d.quality_score }))

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.full_name.split(' ')[0]}`}
        subtitle="Overview of your data quality and pipeline activity."
        action={
          <Link to="/datasets" className={buttonClasses('primary')}>
            <Upload className="h-4 w-4" /> Upload dataset
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Database} label="Datasets" value={formatNumber(data.total_datasets)} hint={`${formatNumber(data.total_rows)} total rows`} color="#38bdf8" />
        <Stat
          icon={Gauge}
          label="Average quality score"
          value={data.avg_quality_score ?? '–'}
          hint="Across all datasets"
          color={scoreColor(data.avg_quality_score)}
        />
        <Stat icon={Workflow} label="Pipelines" value={formatNumber(data.total_pipelines)} color="#a78bfa" />
        <Stat icon={Workflow} label="Successful runs" value={formatNumber(data.runs_success)} hint={`${data.runs_failed} failed`} color="#34d399" />
      </div>

      {data.total_datasets === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={Upload}
            title="Upload your first dataset"
            text="Upload a CSV or Excel file and DataPulse will score its quality instantly."
            action={
              <Link to="/datasets" className={buttonClasses('primary')}>
                Go to datasets
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-6 xl:grid-cols-5">
          <Card className="p-5 xl:col-span-3">
            <p className="text-sm font-semibold text-white">Quality score by dataset</p>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                    contentStyle={{ background: '#0a0e1a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, color: '#fff' }}
                  />
                  <Bar dataKey="score" radius={[8, 8, 0, 0]}>
                    {chart.map((d, i) => (
                      <Cell key={i} fill={scoreColor(d.score)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-5 xl:col-span-2">
            <p className="text-sm font-semibold text-white">Recent pipeline runs</p>
            {data.recent_runs.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No runs yet. Create a pipeline to automate cleaning.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {data.recent_runs.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0b0f1c] px-3.5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{r.pipeline_name}</p>
                      <p className="text-xs text-slate-500">{formatDate(r.started_at)}</p>
                    </div>
                    <Badge kind={r.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5 xl:col-span-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-white">Recent datasets</p>
              <Link to="/datasets" className="text-sm font-medium text-sky-400 hover:text-violet-400">
                View all
              </Link>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="pb-2 pr-4 font-medium">Name</th>
                    <th className="pb-2 pr-4 font-medium">Source</th>
                    <th className="pb-2 pr-4 font-medium">Rows</th>
                    <th className="pb-2 pr-4 font-medium">Score</th>
                    <th className="pb-2 font-medium">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent_datasets.slice(0, 5).map((d) => (
                    <tr key={d.id} className="border-t border-white/5">
                      <td className="py-3 pr-4">
                        <Link to={`/quality/${d.id}`} className="font-medium text-white hover:text-sky-300">
                          {d.name}
                        </Link>
                      </td>
                      <td className="py-3 pr-4"><Badge kind={d.source} /></td>
                      <td className="py-3 pr-4 text-slate-300">{formatNumber(d.row_count)}</td>
                      <td className="py-3 pr-4 font-semibold" style={{ color: scoreColor(d.quality_score) }}>
                        {d.quality_score ?? '–'}
                      </td>
                      <td className="py-3 text-slate-400">{formatDate(d.created_at)}</td>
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