import { label } from '../utils/format'

const STYLES = {
  login: 'bg-emerald-100 text-emerald-700',
  register: 'bg-emerald-100 text-emerald-700',
  create: 'bg-emerald-100 text-emerald-700',
  move_in: 'bg-emerald-100 text-emerald-700',
  mark_paid: 'bg-emerald-100 text-emerald-700',
  submit: 'bg-sky-100 text-sky-700',
  generate: 'bg-sky-100 text-sky-700',
  approve: 'bg-indigo-100 text-indigo-700',
  update: 'bg-amber-100 text-amber-700',
  move_out: 'bg-amber-100 text-amber-700',
  delete: 'bg-red-100 text-red-700',
  decline: 'bg-red-100 text-red-700',
  login_failed: 'bg-red-100 text-red-700',
  logout: 'bg-zinc-200 text-zinc-700',
  export: 'bg-zinc-200 text-zinc-700',
}

export default function ActionBadge({ action }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLES[action] || 'bg-zinc-100 text-zinc-700'}`}>
      {label(action)}
    </span>
  )
}
