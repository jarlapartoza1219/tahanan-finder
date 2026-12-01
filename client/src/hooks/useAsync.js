import { useState } from 'react'
import { fieldErrors, getError } from '../api/client'

// Wraps a save/delete action: tracks "busy", and captures the error message
// plus per-field errors from the API.
//   const { busy, error, errors, run } = useAsync()
//   if (await run(() => api.post('/rooms', body))) onSaved()
export function useAsync() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [errors, setErrors] = useState({})

  async function run(fn) {
    setBusy(true)
    setError('')
    setErrors({})
    try {
      await fn()
      return true
    } catch (err) {
      setError(getError(err))
      setErrors(fieldErrors(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, errors, run }
}
