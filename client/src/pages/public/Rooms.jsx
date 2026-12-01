import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import RoomCard from '../../components/RoomCard'
import { useFetch } from '../../hooks/useFetch'
import { ROOM_TYPES, roomType } from '../../utils/format'

const BLANK = { q: '', location: '', capacity: '', status: '', min_price: '', max_price: '', sort: 'newest' }
const fromParams = (p) => Object.fromEntries(Object.keys(BLANK).map((k) => [k, p.get(k) ?? BLANK[k]]))

export default function Rooms() {
  // Filters live in the URL, so a filtered search can be bookmarked or shared
  const [params, setParams] = useSearchParams()
  const [draft, setDraft] = useState(() => fromParams(params))

  const query = new URLSearchParams(params)
  query.set('limit', '9')
  const { data, loading, error } = useFetch(`/rooms?${query}`)
  const { data: locations } = useFetch('/rooms/locations')

  const set = (e) => setDraft({ ...draft, [e.target.name]: e.target.value })

  function apply(e) {
    e.preventDefault()
    const next = new URLSearchParams()
    for (const [k, v] of Object.entries(draft)) {
      if (v && !(k === 'sort' && v === 'newest')) next.set(k, v)
    }
    setParams(next)
  }

  // Room-type chips apply straight away
  function pickType(value) {
    const next = new URLSearchParams(params)
    if (value) next.set('capacity', value)
    else next.delete('capacity')
    next.delete('page')
    setParams(next)
    setDraft({ ...draft, capacity: value })
  }

  function reset() {
    setDraft(BLANK)
    setParams({})
  }

  function goToPage(page) {
    const next = new URLSearchParams(params)
    next.set('page', page)
    setParams(next)
    window.scrollTo({ top: 0 })
  }

  const pg = data?.pagination
  const activeType = params.get('capacity') || ''
  const chip = (active) =>
    `rounded-full px-4 py-1.5 text-sm font-medium transition ${
      active ? 'bg-brand-600 text-white shadow-sm' : 'bg-white text-zinc-600 ring-1 ring-zinc-200 hover:bg-zinc-50'
    }`

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Browse rooms</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Prices are <strong>per person</strong>. The more people share a room, the cheaper it is for each of them.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Room type">
        <button onClick={() => pickType('')} className={chip(activeType === '')}>All types</button>
        {ROOM_TYPES.map((n) => (
          <button key={n} onClick={() => pickType(String(n))} className={chip(activeType === String(n))}>
            {roomType(n)}
          </button>
        ))}
      </div>

      <form onSubmit={apply} className="card grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <label className="label">Search</label>
          <input name="q" value={draft.q} onChange={set} placeholder="Room name or location" className="input" />
        </div>
        <div>
          <label className="label">Location</label>
          <select name="location" value={draft.location} onChange={set} className="input">
            <option value="">All locations</option>
            {locations?.data.map((l) => <option key={l}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Availability</label>
          <select name="status" value={draft.status} onChange={set} className="input">
            <option value="">Any</option>
            <option value="vacant">Available (free beds)</option>
            <option value="occupied">Full</option>
            <option value="maintenance">Maintenance</option>
          </select>
        </div>
        <div>
          <label className="label">Sort by</label>
          <select name="sort" value={draft.sort} onChange={set} className="input">
            <option value="newest">Newest</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </select>
        </div>
        <div>
          <label className="label">Min price per person (₱)</label>
          <input name="min_price" type="number" min="0" value={draft.min_price} onChange={set} className="input" />
        </div>
        <div>
          <label className="label">Max price per person (₱)</label>
          <input name="max_price" type="number" min="0" value={draft.max_price} onChange={set} className="input" />
        </div>
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3 lg:justify-end">
          <button type="button" onClick={reset} className="btn btn-outline">Reset</button>
          <button className="btn btn-primary">Apply filters</button>
        </div>
      </form>

      {loading && <p className="text-zinc-500">Loading rooms…</p>}
      {error && <p className="text-red-600">{error}</p>}
      {data && data.data.length === 0 && (
        <p className="card p-8 text-center text-zinc-500">No rooms match your filters.</p>
      )}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data?.data.map((room) => <RoomCard key={room.id} room={room} />)}
      </div>

      {pg && pg.pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button className="btn btn-outline" disabled={pg.page <= 1} onClick={() => goToPage(pg.page - 1)}>
            Previous
          </button>
          <span className="text-sm text-zinc-500">Page {pg.page} of {pg.pages}</span>
          <button className="btn btn-outline" disabled={pg.page >= pg.pages} onClick={() => goToPage(pg.page + 1)}>
            Next
          </button>
        </div>
      )}
    </div>
  )
}
