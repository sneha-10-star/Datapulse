import api from './authService'

export const listDatasets = async () => (await api.get('/datasets')).data

export async function uploadDataset(file, name, onProgress) {
  const form = new FormData()
  form.append('file', file)
  if (name) form.append('name', name)
  const { data } = await api.post('/datasets/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 180000,
    onUploadProgress: (e) => onProgress?.(e.total ? Math.round((e.loaded * 100) / e.total) : 0),
  })
  return data
}

export const deleteDataset = async (id) => (await api.delete(`/datasets/${id}`)).data
export const getPreview = async (id, rows = 50) =>
  (await api.get(`/datasets/${id}/preview`, { params: { rows } })).data
export const getQuality = async (id) => (await api.get(`/datasets/${id}/quality`)).data
export const reanalyzeDataset = async (id) => (await api.post(`/datasets/${id}/quality/analyze`)).data
export const cleanDataset = async (id, payload) =>
  (await api.post(`/datasets/${id}/clean`, payload, { timeout: 180000 })).data
export const getDashboardSummary = async () => (await api.get('/dashboard/summary')).data

async function download(url, fallbackName) {
  const res = await api.get(url, { responseType: 'blob', timeout: 120000 })
  const disposition = res.headers['content-disposition'] || ''
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)
  const filename = match ? decodeURIComponent(match[1]) : fallbackName
  const blobUrl = URL.createObjectURL(res.data)
  const link = document.createElement('a')
  link.href = blobUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(blobUrl)
}

export const downloadDataset = (id) => download(`/datasets/${id}/download`, 'dataset.csv')
export const downloadReport = (id, kind) => download(`/reports/${id}/${kind}`, `report.${kind}`) 