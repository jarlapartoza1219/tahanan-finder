import { useState } from 'react'

// Search/filter/page state for admin tables.
//   const list = useListQuery({ q: '', status: '' })
//   useFetch(`/rooms?${list.qs}`)
export function useListQuery(defaults, limit = 10) {
  const [initial] = useState(defaults)
  const [draft, setDraft] = useState(initial)
  const [applied, setApplied] = useState(initial)
  const [page, setPage] = useState(1)

  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(applied)) if (v) params.set(k, v)
  params.set('page', page)
  params.set('limit', limit)

  const blank = Object.fromEntries(Object.keys(initial).map((k) => [k, '']))

  // Dropdowns and dates apply immediately
  const set = (name, value) => {
    const next = { ...draft, [name]: value }
    setDraft(next)
    setApplied(next)
    setPage(1)
  }

  return {
    draft,
    page,
    setPage,
    set,
    qs: params.toString(),
    onDraft: (e) => setDraft({ ...draft, [e.target.name]: e.target.value }), // typing
    onInstant: (e) => set(e.target.name, e.target.value),
    submit: (e) => {
      e.preventDefault()
      setApplied(draft)
      setPage(1)
    },
    reset: () => {
      setDraft(blank)
      setApplied(blank)
      setPage(1)
    },
  }
}
