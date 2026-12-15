import { History, Pencil, Play, Plus, Trash2, Workflow } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../components/Alert'
import ConfirmDialog from '../components/ConfirmDialog'
import DatasetSelect from '../components/DatasetSelect'
import StepBuilder from '../components/StepBuilder'
import { Badge, Button, Card, EmptyState, PageHeader, Spinner, buttonClasses, inputClass } from '../components/ui'
import useDatasets from '../hooks/useDatasets'
import { getErrorMessage } from '../services/authService'
import { getQuality } from '../services/dataService'
import { createPipeline, deletePipeline, listPipelines, listRuns, runPipeline, updatePipeline } from '../services/pipelineService'
import { formatDate, formatNumber } from '../utils/format'
import { stepLabel } from '../utils/steps'

export default function Pipelines() {
  const { datasets, reload: reloadDatasets } = useDatasets()
  const [pipelines, setPipelines] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(null)
  const [columns, setColumns] = useState([])
  const [saving, setSaving] = useState(false)
  const [runningId, setRunningId] = useState(null)
  const [targets, setTargets] = useState({}) // pipelineId -> dataset chosen to run on
  const [history, setHistory] = useState({})
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const datasetName = (id) => datasets.find((d) => d.id === id)?.name || 'Deleted dataset'

  const load = useCallback(async () => {
    try {
      setPipelines(await listPipelines())
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const sampleId = form?.dataset_id
  useEffect(() => {
    if (!sampleId) { setColumns([]); return }
    getQuality(sampleId).then((d) => setColumns(d.report.columns)).catch(() => setColumns([]))
  }, [sampleId])

  const getTarget = (p) => {
    if (targets[p.id]) return targets[p.id]
    if (p.dataset_id && datasets.some((d) => d.id === p.dataset_id)) return String(p.dataset_id)
    return datasets[0] ? String(datasets[0].id) : ''
  }

  const openNew = () => {
    setForm({ id: null, name: '', description: '', dataset_id: datasets[0] ? String(datasets[0].id) : '', steps: [] })
    setError('')
    setNotice('')
  }

  const save = async () => {
    setError('')
    if (form.name.trim().length < 2) return setError('Enter a pipeline name (at least 2 characters).')
    if (form.steps.length === 0) return setError('Add at least one step.')
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      dataset_id: form.dataset_id ? Number(form.dataset_id) : null,
      steps: form.steps,
    }
    setSaving(true)
    try {
      if (form.id) await updatePipeline(form.id, payload)
      else await createPipeline(payload)
      setForm(null)
      setNotice('Pipeline saved. Choose a dataset on its card and press Run.')
      await load()
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const refreshHistory = async (p) => {
    try {
      const runs = await listRuns(p.id)
      setHistory((h) => ({ ...h, [p.id]: runs }))
    } catch { /* ignore */ }
  }

  const run = async (p) => {
    const target = getTarget(p)
    if (!target) return setError('Select a dataset to run this pipeline on.')
    setError('')
    setNotice('')
    setRunningId(p.id)
    try {
      const result = await runPipeline(p.id, Number(target))
      if (result.status === 'success') {
        setNotice(`"${p.name}" ran on "${datasetName(Number(target))}": ${formatNumber(result.rows_before)} → ${formatNumber(result.rows_after)} rows. The output dataset was updated.`)
      } else {
        setError(`"${p.name}" failed: ${result.error}`)
      }
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setRunningId(null)
      await load()
      await reloadDatasets()
      if (history[p.id]) await refreshHistory(p)
    }
  }

  const toggleHistory = async (p) => {
    if (history[p.id]) { setHistory((h) => ({ ...h, [p.id]: undefined })); return }
    setHistory((h) => ({ ...h, [p.id]: [] }))
    await refreshHistory(p)
  }

  const confirmRemove = async () => {
    setDeleting(true)
    try {
      await deletePipeline(toDelete.id)
      setNotice(`Pipeline "${toDelete.name}" was deleted.`)
      setToDelete(null)
      await load()
    } catch (e) {
      setError(getErrorMessage(e))
      setToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Pipelines"
        subtitle="Save a recipe of cleaning steps once, then run it on any dataset you choose."
        action={!form && datasets.length > 0 && (
          <Button onClick={openNew}><Plus className="h-4 w-4" /> New pipeline</Button>
        )}
      />

      <div className="mb-6 space-y-3">
        {error && <Alert>{error}</Alert>}
        {notice && <Alert type="success">{notice}</Alert>}
      </div>

      {form && (
        <Card className="mb-8 p-6">
          <p className="text-base font-semibold text-white">{form.id ? 'Edit pipeline' : 'New pipeline'}</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-200">Pipeline name</span>
              <input className={inputClass} value={form.name} maxLength={150} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Standard customer cleanup" />
            </label>
            <div>
              <DatasetSelect datasets={datasets} value={form.dataset_id} onChange={(id) => setForm({ ...form, dataset_id: id })} label="Sample dataset (only to show column names)" />
            </div>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-sm font-medium text-slate-200">Description (optional)</span>
              <input className={inputClass} value={form.description} maxLength={1000} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </label>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            The sample dataset does not limit the pipeline. You choose the real dataset each time you press Run.
          </p>
          <div className="mt-6">
            <p className="mb-3 text-sm font-semibold text-white">Steps</p>
            <StepBuilder steps={form.steps} onChange={(steps) => setForm({ ...form, steps })} columns={columns} />
          </div>
          <div className="mt-6 flex gap-3">
            <Button loading={saving} onClick={save}>Save pipeline</Button>
            <Button variant="secondary" onClick={() => { setForm(null); setError('') }}>Cancel</Button>
          </div>
        </Card>
      )}

      {loading ? (
        <Spinner />
      ) : datasets.length === 0 ? (
        <EmptyState icon={Workflow} title="Upload a dataset first" text="Pipelines run on your datasets." action={<Link to="/datasets" className={buttonClasses('primary')}>Upload dataset</Link>} />
      ) : pipelines.length === 0 && !form ? (
        <EmptyState icon={Workflow} title="No pipelines yet" text="Create one to reuse your cleaning steps on any dataset." />
      ) : (
        <div className="space-y-4">
          {pipelines.map((p) => (
            <Card key={p.id} className="p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-base font-semibold text-white">{p.name}</p>
                    {p.last_status && <Badge kind={p.last_status} />}
                  </div>
                  {p.description && <p className="mt-1 text-sm text-slate-400">{p.description}</p>}
                  <p className="mt-1 text-xs text-slate-500">Updated {formatDate(p.updated_at)}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {p.steps.map((s, i) => (
                      <span key={i} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300">{i + 1}. {stepLabel(s.type)}</span>
                    ))}
                  </div>
                </div>

                <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-end">
                  <DatasetSelect
                    datasets={datasets}
                    value={getTarget(p)}
                    onChange={(id) => setTargets((t) => ({ ...t, [p.id]: id }))}
                    label="Run on dataset"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button loading={runningId === p.id} onClick={() => run(p)}><Play className="h-4 w-4" /> Run</Button>
                    <Button variant="secondary" onClick={() => toggleHistory(p)}><History className="h-4 w-4" /></Button>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setForm({ id: p.id, name: p.name, description: p.description || '', dataset_id: p.dataset_id ? String(p.dataset_id) : (datasets[0] ? String(datasets[0].id) : ''), steps: p.steps })
                        setError('')
                        window.scrollTo({ top: 0, behavior: 'smooth' })
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="danger" onClick={() => setToDelete(p)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
              </div>

              {history[p.id] && (
                <div className="mt-5 overflow-x-auto border-t border-white/10 pt-4">
                  {history[p.id].length === 0 ? (
                    <p className="text-sm text-slate-500">No runs yet.</p>
                  ) : (
                    <table className="min-w-full text-left text-sm">
                      <thead className="text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="pb-2 pr-4 font-medium">Started</th>
                          <th className="pb-2 pr-4 font-medium">Dataset</th>
                          <th className="pb-2 pr-4 font-medium">Status</th>
                          <th className="pb-2 pr-4 font-medium">Rows</th>
                          <th className="pb-2 font-medium">Result</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history[p.id].map((r) => (
                          <tr key={r.id} className="border-t border-white/5">
                            <td className="whitespace-nowrap py-2.5 pr-4 text-slate-300">{formatDate(r.started_at)}</td>
                            <td className="py-2.5 pr-4 text-slate-300">{r.source_dataset_id ? datasetName(r.source_dataset_id) : '–'}</td>
                            <td className="py-2.5 pr-4"><Badge kind={r.status} /></td>
                            <td className="py-2.5 pr-4 text-slate-300">{r.rows_before != null ? `${formatNumber(r.rows_before)} → ${formatNumber(r.rows_after)}` : '–'}</td>
                            <td className="py-2.5 text-xs text-slate-400">
                              {r.status === 'failed' ? r.error : r.output_dataset_id ? <Link to={`/quality/${r.output_dataset_id}`} className="text-sky-400 hover:text-violet-400">View output dataset</Link> : '–'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {toDelete && (
        <ConfirmDialog
          title="Delete this pipeline?"
          message={`"${toDelete.name}" and its run history will be removed. Datasets it created are kept.`}
          loading={deleting}
          onConfirm={confirmRemove}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  )
}