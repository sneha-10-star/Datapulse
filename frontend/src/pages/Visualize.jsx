import { toPng } from 'html-to-image'
import { jsPDF } from 'jspdf'
import { Download, FileText, FolderOpen, Lightbulb, Plus, Save, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Alert from '../components/Alert'
import ChartCard from '../components/ChartCard'
import ChartRenderer from '../components/ChartRenderer'
import DatasetSelect from '../components/DatasetSelect'
import { Badge, Button, Card, EmptyState, PageHeader, Spinner, buttonClasses, inputClass } from '../components/ui'
import useDatasets from '../hooks/useDatasets'
import { getErrorMessage } from '../services/authService'
import {
  deleteDashboard, getChartData, getDashboard, getSuggestions, listDashboards, saveDashboard,
} from '../services/chartService'
import { AGGS, CHART_TYPES, defaultTitle, toSpec, typeLabel, uid } from '../utils/charts'
import { formatDate } from '../utils/format'
import ConfirmDialog from '../components/ConfirmDialog'

const MAX_CHARTS = 24
const emptyBuilder = { type: 'bar', x: '', y: '', agg: 'count', top_n: 10, title: '' }

const Field = ({ label, children }) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-medium text-slate-200">{label}</span>
    {children}
  </label>
)

export default function Visualize() {
  const { datasetId } = useParams()
  const navigate = useNavigate()
  const { datasets, loading: listLoading } = useDatasets()
  const exportRef = useRef(null)

  const [columns, setColumns] = useState([])
  const [suggestions, setSuggestions] = useState([])
  const [loading, setLoading] = useState(false)
  const [charts, setCharts] = useState([])
  const [dashId, setDashId] = useState(null)
  const [dashName, setDashName] = useState('My dashboard')
  const [saved, setSaved] = useState([])
  const [builder, setBuilder] = useState(emptyBuilder)
  const [busy, setBusy] = useState('')
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [dashToDelete, setDashToDelete] = useState(null)

  const numericCols = columns.filter((c) => c.kind === 'numeric')
  const datasetName = datasets.find((d) => String(d.id) === String(datasetId))?.name || ''

  const loadSaved = useCallback(async () => {
    try {
      setSaved(await listDashboards())
    } catch {
      /* the list is optional */
    }
  }, [])

  useEffect(() => {
    loadSaved()
  }, [loadSaved])

  useEffect(() => {
    if (!datasetId && datasets.length > 0) navigate(`/visualize/${datasets[0].id}`, { replace: true })
  }, [datasetId, datasets, navigate])

  useEffect(() => {
    if (!datasetId) return undefined
    let cancelled = false
    setLoading(true)
    setError('')
    setNotice('')
    setCharts([])
    setDashId(null)
    setDashName('My dashboard')
    setSuggestions([])
    getSuggestions(datasetId)
      .then((d) => {
        if (cancelled) return
        setColumns(d.columns)
        setSuggestions(d.suggestions)
        setBuilder({ ...emptyBuilder, x: d.columns[0]?.name || '', y: d.columns.find((c) => c.kind === 'numeric')?.name || '' })
      })
      .catch((e) => !cancelled && setError(getErrorMessage(e)))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [datasetId])

  /* ---------- chart builder ---------- */
  const changeType = (type) => {
    const needsNumericX = type === 'histogram' || type === 'scatter'
    const xs = needsNumericX ? numericCols : columns
    const x = xs.some((c) => c.name === builder.x) ? builder.x : xs[0]?.name || ''
    const y = numericCols.find((c) => c.name === builder.y && c.name !== x)?.name
      || numericCols.find((c) => c.name !== x)?.name || ''
    setBuilder({ ...builder, type, x, y, agg: needsNumericX ? 'count' : builder.agg })
  }

  const needsY = builder.type === 'scatter' || (builder.type !== 'histogram' && builder.agg !== 'count')
  const xOptions = builder.type === 'histogram' || builder.type === 'scatter' ? numericCols : columns

  const addCustom = async () => {
    setError('')
    setNotice('')
    if (!builder.x) return setError('Choose a column for the X axis.')
    if (needsY && !builder.y) return setError('Choose a numeric column for the Y axis.')
    if (charts.length >= MAX_CHARTS) return setError(`A dashboard can hold up to ${MAX_CHARTS} charts.`)
    const spec = toSpec({ ...builder, id: uid(), y: needsY ? builder.y : null, title: builder.title.trim() || null })
    setBusy('custom')
    try {
      const built = await getChartData(datasetId, spec)
      setCharts((c) => [...c, { ...spec, title: spec.title || defaultTitle(spec), ...built }])
      setBuilder((b) => ({ ...b, title: '' }))
      setNotice('Chart added to your dashboard.')
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  /* ---------- dashboard actions ---------- */
  const isAdded = (s) => charts.some((c) => c.sourceId === s.id)

  const addSuggestion = (s) => {
    if (isAdded(s)) return
    if (charts.length >= MAX_CHARTS) return setError(`A dashboard can hold up to ${MAX_CHARTS} charts.`)
    const { reason, ...rest } = s
    setCharts((c) => [...c, { ...rest, id: uid(), sourceId: s.id }])
  }

  const addAll = () => {
    const fresh = suggestions.filter((s) => !isAdded(s)).slice(0, MAX_CHARTS - charts.length)
    setCharts((c) => [...c, ...fresh.map(({ reason, ...rest }) => ({ ...rest, id: uid(), sourceId: rest.id }))])
  }

  const removeChart = (id) => setCharts((c) => c.filter((x) => x.id !== id))
  const renameChart = (id, title) => setCharts((c) => c.map((x) => (x.id === id ? { ...x, title } : x)))

  const newDashboard = () => {
    setCharts([])
    setDashId(null)
    setDashName('My dashboard')
    setNotice('')
    setError('')
  }

  const save = async () => {
    setError('')
    setNotice('')
    if (charts.length === 0) return setError('Add at least one chart before saving.')
    if (dashName.trim().length < 2) return setError('Give the dashboard a name (at least 2 characters).')
    setBusy('save')
    try {
      const result = await saveDashboard(
        { name: dashName.trim(), dataset_id: Number(datasetId), charts: charts.map(toSpec) },
        dashId,
      )
      setDashId(result.id)
      setNotice('Dashboard saved.')
      await loadSaved()
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  const openSaved = async (d) => {
    setError('')
    setNotice('')
    setBusy(`open-${d.id}`)
    try {
      const res = await getDashboard(d.id)
      setCharts(res.charts.filter((c) => !c.error))
      setDashId(res.id)
      setDashName(res.name)
      if (res.charts.some((c) => c.error)) setError('Some charts could not be rebuilt and were skipped.')
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

   const confirmRemoveSaved = async () => {
    try {
      await deleteDashboard(dashToDelete.id)
      if (dashId === dashToDelete.id) setDashId(null)
      setDashToDelete(null)
      await loadSaved()
    } catch (e) {
      setError(getErrorMessage(e))
      setDashToDelete(null)
    }
  }

  const exportDashboard = async (format) => {
    if (!exportRef.current || charts.length === 0) return
    setError('')
    setBusy(format)
    setExporting(true)
    try {
      await new Promise((resolve) => setTimeout(resolve, 200))
      const node = exportRef.current
      const dataUrl = await toPng(node, { pixelRatio: 2, backgroundColor: '#05070d', cacheBust: true, skipFonts: true })
      const filename = (dashName.trim() || 'dashboard').replace(/[^A-Za-z0-9._-]+/g, '_')
      if (format === 'png') {
        const link = document.createElement('a')
        link.href = dataUrl
        link.download = `${filename}.png`
        document.body.appendChild(link)
        link.click()
        link.remove()
      } else {
        const w = node.offsetWidth
        const h = node.offsetHeight
        const pdf = new jsPDF({ orientation: w > h ? 'landscape' : 'portrait', unit: 'px', format: [w, h], hotfixes: ['px_scaling'] })
        pdf.addImage(dataUrl, 'PNG', 0, 0, w, h)
        pdf.save(`${filename}.pdf`)
      }
    } catch {
      setError('Could not export the dashboard. Please try again.')
    } finally {
      setExporting(false)
      setBusy('')
    }
  }

  /* ---------- render ---------- */
  if (listLoading) return <Spinner />
  if (datasets.length === 0) {
    return (
      <>
        <PageHeader title="Visualize" subtitle="Turn your cleaned data into charts and dashboards." />
        <EmptyState
          icon={Lightbulb}
          title="No datasets to visualize"
          text="Upload and clean a dataset first."
          action={<Link to="/datasets" className={buttonClasses('primary')}>Upload dataset</Link>}
        />
      </>
    )
  }

  const savedForDataset = saved.filter((s) => String(s.dataset_id) === String(datasetId))

  return (
    <>
      <PageHeader
        title="Visualize"
        subtitle="DataPulse suggests charts that fit your data. Add them to a dashboard, build your own, then download it."
        action={<DatasetSelect datasets={datasets} value={datasetId} onChange={(id) => navigate(`/visualize/${id}`)} />}
      />

      <div className="mb-6 space-y-3">
        {error && <Alert>{error}</Alert>}
        {notice && <Alert type="success">{notice}</Alert>}
      </div>

      {loading ? (
        <Spinner />
      ) : (
        <div className="space-y-8">
          {/* Suggested charts */}
          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-base font-semibold text-white">
                  <Lightbulb className="h-5 w-5 text-amber-300" /> Suggested charts
                </p>
                <p className="text-xs text-slate-500">Chosen automatically from your column types.</p>
              </div>
              {suggestions.length > 0 && (
                <Button variant="secondary" onClick={addAll} disabled={suggestions.every(isAdded)}>
                  <Plus className="h-4 w-4" /> Add all to dashboard
                </Button>
              )}
            </div>
            {suggestions.length === 0 ? (
              <EmptyState title="No suggestions for this dataset" text="The columns did not match any chart rule. You can still build a chart yourself below." />
            ) : (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {suggestions.map((s) => (
                  <Card key={s.id} className="flex flex-col p-4">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-white">{s.title}</p>
                      <Badge kind="pipeline">{typeLabel(s.type)}</Badge>
                    </div>
                    <ChartRenderer type={s.type} data={s.data} xLabel={s.x_label} yLabel={s.y_label} height={190} />
                    <p className="mt-3 flex-1 text-xs text-slate-400">{s.reason}</p>
                    <Button className="mt-4" variant={isAdded(s) ? 'secondary' : 'primary'} disabled={isAdded(s)} onClick={() => addSuggestion(s)}>
                      {isAdded(s) ? 'Added to dashboard' : <><Plus className="h-4 w-4" /> Add to dashboard</>}
                    </Button>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Custom builder */}
          <section>
            <Card className="p-6">
              <p className="text-base font-semibold text-white">Create your own chart</p>
              <p className="mt-1 text-xs text-slate-500">{CHART_TYPES.find((t) => t.value === builder.type)?.hint}</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Field label="Chart type">
                  <select className={inputClass} value={builder.type} onChange={(e) => changeType(e.target.value)}>
                    {CHART_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </Field>
                <Field label={builder.type === 'histogram' || builder.type === 'scatter' ? 'X axis (numeric)' : 'Group by (X axis)'}>
                  <select className={inputClass} value={builder.x} onChange={(e) => setBuilder({ ...builder, x: e.target.value })}>
                    {xOptions.length === 0 && <option value="">No suitable columns</option>}
                    {xOptions.map((c) => (
                      <option key={c.name} value={c.name}>{c.name} ({c.kind})</option>
                    ))}
                  </select>
                </Field>
                {builder.type !== 'histogram' && builder.type !== 'scatter' && (
                  <Field label="Calculation">
                    <select className={inputClass} value={builder.agg} onChange={(e) => setBuilder({ ...builder, agg: e.target.value })}>
                      {AGGS.map((a) => (
                        <option key={a.value} value={a.value}>{a.label}</option>
                      ))}
                    </select>
                  </Field>
                )}
                {needsY && (
                  <Field label="Y axis (numeric)">
                    <select className={inputClass} value={builder.y} onChange={(e) => setBuilder({ ...builder, y: e.target.value })}>
                      {numericCols.length === 0 && <option value="">No numeric columns</option>}
                      {numericCols.map((c) => (
                        <option key={c.name} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </Field>
                )}
                {(builder.type === 'bar' || builder.type === 'pie') && (
                  <Field label="Show top N categories">
                    <input className={inputClass} type="number" min={2} max={50} value={builder.top_n} onChange={(e) => setBuilder({ ...builder, top_n: e.target.value })} />
                  </Field>
                )}
                <Field label="Chart title (optional)">
                  <input className={inputClass} maxLength={150} value={builder.title} onChange={(e) => setBuilder({ ...builder, title: e.target.value })} placeholder="Auto-generated if empty" />
                </Field>
              </div>
              <Button className="mt-5" loading={busy === 'custom'} onClick={addCustom}>
                <Plus className="h-4 w-4" /> Add chart to dashboard
              </Button>
            </Card>
          </section>

          {/* Dashboard */}
          <section>
            <Card className="p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="w-full max-w-md">
                  <Field label="Dashboard name">
                    <input className={inputClass} maxLength={150} value={dashName} onChange={(e) => setDashName(e.target.value)} />
                  </Field>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button loading={busy === 'save'} onClick={save}>
                    <Save className="h-4 w-4" /> {dashId ? 'Update dashboard' : 'Save dashboard'}
                  </Button>
                  <Button variant="secondary" loading={busy === 'png'} disabled={charts.length === 0} onClick={() => exportDashboard('png')}>
                    <Download className="h-4 w-4" /> PNG
                  </Button>
                  <Button variant="secondary" loading={busy === 'pdf'} disabled={charts.length === 0} onClick={() => exportDashboard('pdf')}>
                    <FileText className="h-4 w-4" /> PDF
                  </Button>
                  <Button variant="secondary" onClick={newDashboard}>New</Button>
                </div>
              </div>

              {savedForDataset.length > 0 && (
                <div className="mt-5 border-t border-white/10 pt-4">
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Saved dashboards for this dataset</p>
                  <ul className="flex flex-wrap gap-2">
                    {savedForDataset.map((d) => (
                      <li key={d.id} className={`flex items-center gap-1 rounded-xl border px-3 py-1.5 text-sm ${dashId === d.id ? 'border-indigo-400/60 bg-indigo-500/15 text-white' : 'border-white/10 bg-white/5 text-slate-300'}`}>
                        <button type="button" onClick={() => openSaved(d)} className="flex items-center gap-2 hover:text-white" disabled={busy === `open-${d.id}`}>
                          <FolderOpen className="h-4 w-4" />
                          {d.name}
                          <span className="text-xs text-slate-500">({d.chart_count} charts · {formatDate(d.updated_at)})</span>
                        </button>
                        <button type="button" onClick={() => removeSaved(d)} className="ml-1 rounded p-1 text-red-400 hover:bg-red-500/10" aria-label="Delete saved dashboard">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>

            {charts.length === 0 ? (
              <div className="mt-6">
                <EmptyState icon={Lightbulb} title="Your dashboard is empty" text="Add suggested charts above, or create your own chart." />
              </div>
            ) : (
              <div ref={exportRef} className="mt-6 rounded-2xl bg-[#05070d] p-6">
                <div className="mb-5">
                  <p className="text-xs font-medium uppercase tracking-wide text-sky-400">DataPulse dashboard</p>
                  <p className="mt-1 text-2xl font-extrabold text-white">{dashName.trim() || 'Dashboard'}</p>
                  <p className="text-xs text-slate-400">
                    Dataset: {datasetName} · Generated {new Date().toLocaleDateString()}
                  </p>
                </div>
                <div className="grid gap-5 lg:grid-cols-2">
                  {charts.map((c) => (
                    <ChartCard key={c.id} chart={c} exporting={exporting} onRemove={removeChart} onRename={renameChart} />
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
            {dashToDelete && (
        <ConfirmDialog
          title="Delete this dashboard?"
          message={`"${dashToDelete.name}" will be removed permanently.`}
          onConfirm={confirmRemoveSaved}
          onCancel={() => setDashToDelete(null)}
        />
      )}
    </>
  )
}