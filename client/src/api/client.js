import axios from 'axios'

// All requests go to /api (Vite proxies it to the Express server).
// withCredentials sends the httpOnly login cookie.
const api = axios.create({ baseURL: '/api', withCredentials: true })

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
