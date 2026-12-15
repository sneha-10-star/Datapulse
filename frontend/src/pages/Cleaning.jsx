import { CheckCircle2, Eye, Sparkles, Wand2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Alert from '../components/Alert'
import DatasetSelect from '../components/DatasetSelect'
import StepBuilder from '../components/StepBuilder'
import { Button, Card, EmptyState, PageHeader, Spinner, buttonClasses, inputClass } from '../components/ui'
import useDatasets from '../hooks/useDatasets'
import { getErrorMessage } from '../services/authService'
import { cleanDataset, getQuality } from '../services/dataService'
import { formatNumber, scoreColor } from '../utils/format'
import { defaultParams, stepLabel } from '../utils/steps'

export default function Cleaning() {
  const { datasetId } = useParams()
  const navigate = useNavigate()
  const { datasets, loading, reload } = useDatasets()
  const [report, setReport] = useState(null)
  const [steps, setSteps] = useState([])
  const [outputName, setOutputName] = useState('')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!datasetId && datasets.length > 0) navigate(`/cleaning/${datasets[0].id}`, { replace: true })
  }, [datasetId, datasets, navigate])

  useEffect(() => {
    if (!datasetId) return
    setReport(null)
    setResult(null)
    setSteps([])
    setError('')
    getQuality(datasetId)
      .then((d) => setReport(d.report))
      .catch((e) => setError(getErrorMessage(e)))
  }, [datasetId])

  const suggestSteps = () => {
    if (!report) return
    const next = []
    if (report.summary.duplicate_rows > 0) next.push({ type: 'drop_duplicates', params: defaultParams('drop_duplicates') })
    if (report.columns.some((c) => c.whitespace_issues > 0)) next.push({ type: 'trim_whitespace', params: {} })
    const numeric = report.columns.filter((c) => c.type === 'numeric' && c.missing > 0).map((c) => c.name)
    const text = report.columns.filter((c) => c.type === 'text' && c.missing > 0).map((c) => c.name)
    if (numeric.length) next.push({ type: 'fill_missing', params: { strategy: 'median', columns: numeric } })
    if (text.length) next.push({ type: 'fill_missing', params: { strategy: 'mode', columns: text } })
    if (next.length === 0) setError('No obvious problems found, so there is nothing to suggest.')
    else { setError(''); setSteps(next); setResult(null) }
  }

  const submit = async (dryRun) => {
    if (steps.length === 0) { setError('Add at least one cleaning step.'); return }
    setBusy(dryRun ? 'preview' : 'apply')
    setError('')
    try {
      const data = await cleanDataset(datasetId, { steps, output_name: outputName.trim() || null, dry_run: dryRun })
      setResult({ applied: !dryRun, ...data })
      if (!dryRun) reload()
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBusy('')
    }
  }

  if (loading) return <Spinner />
  if (datasets.length === 0) {
    return (
      <>
        <PageHeader title="Data Cleaning" subtitle="Fix quality problems with repeatable steps." />
        <EmptyState icon={Sparkles} title="No datasets to clean" text="Upload a dataset first." action={<Link to="/datasets" className={buttonClasses('primary')}>Upload dataset</Link>} />
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Data Cleaning"
        subtitle="Build cleaning steps, preview their impact, then save the result as a new dataset. Your original data is never changed."
        action={<DatasetSelect datasets={datasets} value={datasetId} onChange={(id) => navigate(`/cleaning/${id}`)} />}
      />
      {error && <div className="mb-6"><Alert>{error}</Alert></div>}

      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="p-5 xl:col-span-3">
          <div className="mb-5 flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-white">Cleaning steps</p>
            <Button variant="secondary" onClick={suggestSteps} disabled={!report}>
              <Wand2 className="h-4 w-4" /> Suggest steps
            </Button>
          </div>
          {report ? <StepBuilder steps={steps} onChange={(s) => { setSteps(s); setResult(null) }} columns={report.columns} /> : <Spinner />}
        </Card>

        <div className="space-y-6 xl:col-span-2">
          <Card className="p-5">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-200">New dataset name (optional)</span>
              <input className={inputClass} value={outputName} maxLength={150} onChange={(e) => setOutputName(e.target.value)} placeholder="e.g. Customers (cleaned)" />
            </label>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row xl:flex-col 2xl:flex-row">
              <Button variant="secondary" className="flex-1" loading={busy === 'preview'} onClick={() => submit(true)}>
                <Eye className="h-4 w-4" /> Preview impact
              </Button>
              <Button className="flex-1" loading={busy === 'apply'} onClick={() => submit(false)}>
                <Sparkles className="h-4 w-4" /> Apply and save
              </Button>
            </div>
          </Card>

          {result && (
            <Card className="p-5">
              <div className="flex items-center gap-2">
                {result.applied && <CheckCircle2 className="h-5 w-5 text-emerald-400" />}
                <p className="text-sm font-semibold text-white">{result.applied ? 'Cleaned dataset saved' : 'Preview (nothing saved yet)'}</p>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/10 bg-[#0b0f1c] p-3">
                  <p className="text-xs text-slate-400">Rows</p>
                  <p className="text-lg font-bold text-white">{formatNumber(result.rows_before)} → {formatNumber(result.rows_after)}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0b0f1c] p-3">
                  <p className="text-xs text-slate-400">Quality score</p>
                  <p className="text-lg font-bold" style={{ color: scoreColor(result.score_after) }}>{result.score_before ?? '–'} → {result.score_after}</p>
                </div>
              </div>
              <ul className="mt-4 space-y-2">
                {result.logs.map((l) => (
                  <li key={l.step} className="rounded-lg bg-white/[0.03] px-3 py-2 text-xs text-slate-300">
                    <span className="font-semibold text-sky-300">{l.step}. {stepLabel(l.type)}:</span> {l.message}
                  </li>
                ))}
              </ul>
              {result.applied && result.dataset && (
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link to={`/quality/${result.dataset.id}`} className={buttonClasses('primary')}>View quality report</Link>
                  <Link to={`/visualize/${result.dataset.id}`} className={buttonClasses('primary')}>Visualize cleaned data</Link>
                  <Link to="/datasets" className={buttonClasses('secondary')}>Go to datasets</Link>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </>
  )
}