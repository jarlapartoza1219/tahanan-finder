import { useEffect, useState } from 'react'
import api, { getError } from '../api/client'

// const { data, error, loading, reload } = useFetch('/rooms?status=vacant')
export function useFetch(url) {
  const [nonce, setNonce] = useState(0)
  const [state, setState] = useState({ key: null, data: null, error: '' })
  const key = `${url}|${nonce}`

  useEffect(() => {
    let ignore = false
    api
      .get(url)
      .then((res) => !ignore && setState({ key, data: res.data, error: '' }))
      .catch((err) => !ignore && setState({ key, data: null, error: getError(err) }))
    return () => {
      ignore = true
    }
  }, [url, key])

  const ready = state.key === key
  return {
    data: ready ? state.data : null,
    error: ready ? state.error : '',
    loading: !ready,
    reload: () => setNonce((n) => n + 1),
  }
}
