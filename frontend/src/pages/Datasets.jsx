import { Database, Download, Eye, Gauge, Sparkles, Trash2, UploadCloud } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../components/Alert'
import DataPreviewModal from '../components/DataPreviewModal'
import { Badge, Card, EmptyState, PageHeader, Spinner } from '../components/ui'
import useDatasets from '../hooks/useDatasets'
import { getErrorMessage } from '../services/authService'
import { deleteDataset, downloadDataset, uploadDataset } from '../services/dataService'
import { formatBytes, formatDate, formatNumber, scoreColor } from '../utils/format'
import ConfirmDialog from '../components/ConfirmDialog'

export default function Datasets() {
  const { datasets, loading, error: loadError, reload } = useDatasets()
  const fileRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [preview, setPreview] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const handleFile = async (file) => {
    if (!file) return
    setError('')
    setNotice('')
    if (!/\.(csv|xlsx)$/i.test(file.name)) {
      setError('Only .csv and .xlsx files are supported.')
      return
    }
    setUploading(true)
    setProgress(0)
    try {
      await uploadDataset(file, null, setProgress)
      setNotice(`"${file.name}" was uploaded and analysed.`)
      await reload()
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

    const confirmDelete = async () => {
    setDeleting(true)
    setError('')
    try {
      await deleteDataset(toDelete.id)
      setNotice(`"${toDelete.name}" was deleted.`)
      setToDelete(null)
      await reload()
    } catch (e) {
      setError(getErrorMessage(e))
      setToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  const handleDownload = async (d) => {
    try {
      await downloadDataset(d.id)
    } catch (e) {
      setError(getErrorMessage(e))
    }
  }

  const iconBtn = 'rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white'

  return (
    <>
      <PageHeader title="Datasets" subtitle="Upload CSV or Excel files. Every upload is analysed automatically." />

      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFile(e.dataTransfer.files[0]) }}
        onClick={() => !uploading && fileRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition ${
          dragging ? 'border-indigo-400 bg-indigo-500/10 shadow-[0_0_40px_rgba(99,102,241,0.25)]' : 'border-white/15 bg-white/[0.03] hover:border-indigo-400/60'
        }`}
      >
        <input ref={fileRef} type="file" accept=".csv,.xlsx" className="hidden" onChange={(e) => handleFile(e.target.files[0])} />
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-300 shadow-[0_0_24px_rgba(99,102,241,0.3)]">
          <UploadCloud className="h-6 w-6" />
        </span>
        {uploading ? (
          <div className="mx-auto mt-4 max-w-xs">
            <p className="text-sm font-medium text-white">{progress < 100 ? `Uploading… ${progress}%` : 'Analysing data…'}</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-violet-500 transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
        ) : (
          <>
            <p className="mt-4 text-sm font-semibold text-white">Drag and drop a file here, or click to browse</p>
            <p className="mt-1 text-xs text-slate-500">CSV or XLSX, up to 25 MB</p>
          </>
        )}
      </div>

      <div className="mt-6 space-y-3">
        {(error || loadError) && <Alert>{error || loadError}</Alert>}
        {notice && <Alert type="success">{notice}</Alert>}
      </div>

      <Card className="mt-6 overflow-hidden">
        {loading ? (
          <Spinner />
        ) : datasets.length === 0 ? (
          <div className="p-6">
            <EmptyState icon={Database} title="No datasets yet" text="Upload a file above to get started." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-3 py-3 font-medium">Source</th>
                  <th className="px-3 py-3 font-medium">Rows</th>
                  <th className="px-3 py-3 font-medium">Cols</th>
                  <th className="px-3 py-3 font-medium">Size</th>
                  <th className="px-3 py-3 font-medium">Score</th>
                  <th className="px-3 py-3 font-medium">Created</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {datasets.map((d) => (
                  <tr key={d.id} className="border-b border-white/5 last:border-0 hover:bg-white/[0.03]">
                    <td className="px-5 py-3.5 font-medium text-white">{d.name}</td>
                    <td className="px-3 py-3.5"><Badge kind={d.source} /></td>
                    <td className="px-3 py-3.5 text-slate-300">{formatNumber(d.row_count)}</td>
                    <td className="px-3 py-3.5 text-slate-300">{d.column_count}</td>
                    <td className="px-3 py-3.5 text-slate-400">{formatBytes(d.size_bytes)}</td>
                    <td className="px-3 py-3.5 font-bold" style={{ color: scoreColor(d.quality_score) }}>{d.quality_score ?? '–'}</td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-slate-400">{formatDate(d.created_at)}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-0.5">
                        <button className={iconBtn} title="Preview data" onClick={() => setPreview(d)}><Eye className="h-4 w-4" /></button>
                        <Link className={iconBtn} title="Quality analysis" to={`/quality/${d.id}`}><Gauge className="h-4 w-4" /></Link>
                        <Link className={iconBtn} title="Clean this dataset" to={`/cleaning/${d.id}`}><Sparkles className="h-4 w-4" /></Link>
                        <button className={iconBtn} title="Download CSV" onClick={() => handleDownload(d)}><Download className="h-4 w-4" /></button>
                        <button className="rounded-lg p-2 text-red-400 transition hover:bg-red-500/10" title="Delete" onClick={() => setToDelete(d)}><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {preview && <DataPreviewModal dataset={preview} onClose={() => setPreview(null)} />}
              {toDelete && (
        <ConfirmDialog
          title="Delete this dataset?"
          message={`"${toDelete.name}" will be removed permanently, together with any saved dashboards that use it. Pipelines are kept.`}
          loading={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
    
  )
}