import api from './authService'

export const getSuggestions = async (datasetId) =>
  (await api.get(`/charts/${datasetId}/suggestions`, { timeout: 60000 })).data

export const getChartData = async (datasetId, spec) =>
  (await api.post(`/charts/${datasetId}/data`, spec, { timeout: 60000 })).data

export const listDashboards = async () => (await api.get('/saved-dashboards')).data
export const getDashboard = async (id) => (await api.get(`/saved-dashboards/${id}`, { timeout: 60000 })).data
export const saveDashboard = async (payload, id) =>
  id
    ? (await api.put(`/saved-dashboards/${id}`, payload)).data
    : (await api.post('/saved-dashboards', payload)).data
export const deleteDashboard = async (id) => (await api.delete(`/saved-dashboards/${id}`)).data