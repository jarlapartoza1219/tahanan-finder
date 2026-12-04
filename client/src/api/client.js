import axios from 'axios'

const TOKEN_STORAGE_KEY = 'tahanan_auth_token'

const apiBase = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/+$/, '')}/api`
  : '/api'

// All requests go to /api locally (via Vite proxy) or VITE_API_URL/api in production.
// withCredentials sends the httpOnly login cookie, and the interceptor attaches
// a Bearer token when stored as a fallback for cross-site cookie restrictions.
const api = axios.create({ baseURL: apiBase, withCredentials: true })

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
  }
}

export function getAuthToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

api.interceptors.request.use((config) => {
  const token = getAuthToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// One readable message from any failed request
export function getError(err) {
  const data = err.response?.data
  if (data?.errors?.length) return data.errors.map((e) => e.message).join(' ')
  if (data?.message) return data.message
  if (err.request) return 'Cannot reach the server. Is the API running?'
  return 'Something went wrong.'
}

// { field: message } for showing errors under each input
export function fieldErrors(err) {
  const out = {}
  for (const e of err.response?.data?.errors || []) {
    if (!out[e.field]) out[e.field] = e.message
  }
  return out
}

export default api