import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
})

// CSRF token is kept in memory only (never in localStorage).
let csrfToken = null

api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toLowerCase()
  if (csrfToken && !['get', 'head', 'options'].includes(method)) {
    config.headers['X-CSRF-Token'] = csrfToken
  }
  return config
})

export function getErrorMessage(error) {
  if (!error.response) {
    return 'Unable to reach the server. Please check your connection and try again.'
  }
  const detail = error.response.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg
  return 'Something went wrong. Please try again.'
}

export async function register({ name, email, password }) {
  const { data } = await api.post('/auth/register', { name, email, password })
  return data
}

export async function login({ email, password, rememberMe }) {
  const { data } = await api.post('/auth/login', {
    email,
    password,
    remember_me: rememberMe,
  })
  csrfToken = data.csrf_token
  return data
}

export async function fetchCurrentUser() {
  const { data } = await api.get('/auth/me')
  csrfToken = data.csrf_token
  return data
}

export async function logout() {
  try {
    await api.post('/auth/logout')
  } finally {
    csrfToken = null
  }
}

export default api