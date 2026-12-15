import api from './authService'

export const listPipelines = async () => (await api.get('/pipelines')).data
export const createPipeline = async (payload) => (await api.post('/pipelines', payload)).data
export const updatePipeline = async (id, payload) => (await api.put(`/pipelines/${id}`, payload)).data
export const deletePipeline = async (id) => (await api.delete(`/pipelines/${id}`)).data
export const runPipeline = async (id, datasetId) =>
  (await api.post(`/pipelines/${id}/run`, { dataset_id: datasetId }, { timeout: 180000 })).data
export const listRuns = async (id) => (await api.get(`/pipelines/${id}/runs`)).data