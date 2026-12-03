import { statusLabel } from '../utils/format'

const COLORS = {
  // rooms
  vacant: 'bg-emerald-100 text-emerald-700',
  occupied: 'bg-zinc-200 text-zinc-700',
  maintenance: 'bg-amber-100 text-amber-700',
  // applications
  submitted: 'bg-sky-100 text-sky-700',
  approved: 'bg-indigo-100 text-indigo-700',
  moved_in: 'bg-emerald-100 text-emerald-700',
  declined: 'bg-red-100 text-red-700',
  // payments
  paid: 'bg-emerald-100 text-emerald-700',
  unpaid: 'bg-amber-100 text-amber-700',
  overdue: 'bg-red-100 text-red-700',
  pending: 'bg-sky-100 text-sky-700',
  // tenants and users
  active: 'bg-emerald-100 text-emerald-700',
  moved_out: 'bg-zinc-200 text-zinc-700',
  inactive: 'bg-zinc-200 text-zinc-600',
  admin: 'bg-indigo-100 text-indigo-700',
  user: 'bg-zinc-100 text-zinc-700',
}

export default function StatusBadge({ status }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
        COLORS[status] || 'bg-zinc-100 text-zinc-700'
      }`}
    >
      {statusLabel(status)}
    </span>
  )
}
