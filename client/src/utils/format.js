export const peso = (n) =>
  `₱${Number(n).toLocaleString('en-PH', { maximumFractionDigits: 2 })}`

const toDate = (value) =>
  new Date(value.length === 10 ? `${value}T00:00:00` : value.replace(' ', 'T'))

// Accepts 'YYYY-MM-DD' or 'YYYY-MM-DD HH:MM:SS' (what the API returns)
export function formatDate(value) {
  if (!value) return '—'
  return toDate(value).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })
}

export function formatDateTime(value) {
  if (!value) return '—'
  return toDate(value).toLocaleString('en-PH', {
    year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

// Today as YYYY-MM-DD in the browser's local time
export function todayStr() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// 'moved_in' -> 'Moved in'
export const label = (s) => (s ? s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '')

// For rooms, "vacant" means "has a free bed" and "occupied" means "every bed is taken"
export const statusLabel = (s) =>
  ({ vacant: 'Available', occupied: 'Full', pending: 'Waiting for confirmation' })[s] ?? label(s)

// ---- Room types: how many people share a room (the price is per person) ----
export const ROOM_TYPES = [1, 2, 4, 6, 8]
export const roomType = (capacity) => (capacity === 1 ? 'Solo' : `${capacity} persons`)
export const roomTypeLong = (capacity) => (capacity === 1 ? 'Solo room' : `${capacity}-person room`)
export const bedsFree = (room) => Math.max(0, room.capacity - (room.occupants || 0))

export function bedsText(room) {
  if (room.status === 'maintenance') return 'Under maintenance'
  const free = bedsFree(room)
  if (free === 0) return 'Full'
  if (room.capacity === 1) return 'Available'
  return `${free} of ${room.capacity} beds free`
}

// '2026-11' -> 'Nov 2026'   and   '2026-11' -> 'Nov'
export const formatMonth = (m) => {
  if (!m) return '—'
  const [y, mo] = m.split('-')
  return new Date(Number(y), Number(mo) - 1, 1).toLocaleDateString('en-PH', { month: 'short', year: 'numeric' })
}
export const monthShort = (m) => {
  const [y, mo] = m.split('-')
  return new Date(Number(y), Number(mo) - 1, 1).toLocaleDateString('en-PH', { month: 'short' })
}
