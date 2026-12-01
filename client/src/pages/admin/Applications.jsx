import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Eye, LogIn, Trash2, X } from 'lucide-react'
import api from '../../api/client'
import ConfirmModal from '../../components/ConfirmModal'
import DataTable from '../../components/DataTable'
import Field from '../../components/Field'
import IconButton from '../../components/IconButton'
import Modal from '../../components/Modal'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import StatusBadge from '../../components/StatusBadge'
import StatusTracker from '../../components/StatusTracker'
import { useAsync } from '../../hooks/useAsync'
import { useFetch } from '../../hooks/useFetch'
import { useListQuery } from '../../hooks/useListQuery'
import { bedsFree, formatDate, formatDateTime, label, peso, roomType, roomTypeLong } from '../../utils/format'

const TABS = ['', 'submitted', 'approved', 'moved_in', 'declined']

function DetailsModal({ id, onClose }) {
  const { data, loading, error } = useFetch(`/applications/${id}`)
  const a = data?.data

  return (
    <Modal title={`Application #${id}`} onClose={onClose} wide>
      {loading && <p className="text-zinc-500">Loading…</p>}
      {error && <p className="text-red-600">{error}</p>}
      {a && (
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold">{a.room_title}</p>
              <p className="text-sm text-zinc-500">{a.room_location} · {roomTypeLong(a.room_capacity)} · {peso(a.room_price)} per person/month</p>
            </div>
            <StatusBadge status={a.status} />
          </div>
          <StatusTracker status={a.status} />
          {a.decline_reason && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Reason: {a.decline_reason}</p>}

          <div className="grid gap-6 sm:grid-cols-2">
            <dl className="space-y-2 text-sm">
              {[
                ['Applicant', a.applicant_name],
                ['Email', a.user_email],
                ['Mobile', a.phone],
                ['School / workplace', a.school_or_workplace],
                ['Emergency contact', `${a.emergency_contact_name} (${a.emergency_contact_phone})`],
                ['Desired move-in', formatDate(a.desired_move_in_date)],
                ['Terms accepted', formatDateTime(a.terms_accepted_at)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-zinc-500">{k}</dt><dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <ol className="space-y-3 border-l-2 border-zinc-200 pl-4 text-sm">
              {a.history.map((h, i) => (
                <li key={i}>
                  <StatusBadge status={h.new_status} />
                  {h.note && <p className="mt-1 text-zinc-600">{h.note}</p>}
                  <p className="text-xs text-zinc-500">{formatDateTime(h.created_at)}{h.changed_by_name ? ` · ${h.changed_by_name}` : ''}</p>
                </li>
              ))}
            </ol>
          </div>
          {a.message && <p className="whitespace-pre-line rounded-lg bg-zinc-50 p-3 text-sm text-zinc-600">{a.message}</p>}
        </div>
      )}
    </Modal>
  )
}

function DeclineModal({ app, onClose, onSaved }) {
  const [note, setNote] = useState('')
  const { busy, error, run } = useAsync()

  async function submit(e) {
    e.preventDefault()
    const ok = await run(() => api.patch(`/applications/${app.id}/status`, { status: 'declined', note: note.trim() || undefined }))
    if (ok) onSaved()
  }

  return (
    <Modal title="Decline application" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-zinc-600">Decline <strong>{app.applicant_name}</strong>’s application for {app.room_title}? This cannot be undone.</p>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <Field label="Reason (optional)" hint={`The applicant can see this. ${note.length}/255`}>
          <textarea rows={3} maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} className="input" />
        </Field>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-danger" disabled={busy}>{busy ? 'Declining…' : 'Decline application'}</button>
        </div>
      </form>
    </Modal>
  )
}

function MoveInModal({ app, onClose, onSaved }) {
  // Only rooms of the SAME type the applicant chose, and only those with a free bed
  const { data, loading, error: roomsError } = useFetch(
    `/rooms?capacity=${app.room_capacity}&status=vacant&limit=100`
  )
  const rooms = data?.data || []
  const [form, setForm] = useState({ move_in_date: app.desired_move_in_date, deposit_amount: 0 })
  const [pickedRoom, setPickedRoom] = useState(null)
  const [typedRent, setTypedRent] = useState(null)
  const [clientErrors, setClientErrors] = useState({})
  const { busy, error, errors, run } = useAsync()

  // Default to the room they applied for (if it still has space), else the first room with space
  const roomId = pickedRoom ?? (rooms.some((r) => r.id === app.room_id) ? app.room_id : rooms[0]?.id)
  const room = rooms.find((r) => r.id === roomId)
  const rent = typedRent ?? room?.price ?? app.room_price // price per person of the chosen room

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  const err = (n) => clientErrors[n] || errors[n]

  async function submit(e) {
    e.preventDefault()
    const v = {}
    if (!roomId) v.room_id = 'No room of this type has a free bed.'
    if (!form.move_in_date) v.move_in_date = 'Choose the move-in date.'
    if (form.deposit_amount === '' || Number(form.deposit_amount) < 0) v.deposit_amount = 'Enter 0 or more.'
    if (!(Number(rent) > 0)) v.monthly_rent = 'Enter a monthly rent greater than 0.'
    setClientErrors(v)
    if (Object.keys(v).length) return

    const ok = await run(() => api.patch(`/applications/${app.id}/status`, {
      status: 'moved_in',
      room_id: roomId,
      move_in_date: form.move_in_date,
      deposit_amount: Number(form.deposit_amount),
      monthly_rent: Number(rent),
    }))
    if (ok) onSaved()
  }

  return (
    <Modal title="Move in tenant" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="rounded-lg bg-zinc-50 p-3 text-sm text-zinc-600">
          <strong>{app.applicant_name}</strong> applied for a <strong>{roomTypeLong(app.room_capacity)}</strong>. Choose which
          room to place them in. This creates their tenant record, takes one bed, and adds the first rent payment, due on the
          move-in date.
        </p>
        {(error || roomsError) && !Object.keys(errors).length && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error || roomsError}</p>
        )}

        <Field label="Place in room" required error={err('room_id')} hint="Only rooms of the same type with a free bed are listed.">
          {loading ? (
            <p className="text-sm text-zinc-500">Loading rooms…</p>
          ) : rooms.length === 0 ? (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              Every {roomTypeLong(app.room_capacity)} is full or under maintenance, so this person cannot be placed yet.
            </p>
          ) : (
            <select
              value={roomId ?? ''}
              onChange={(e) => { setPickedRoom(Number(e.target.value)); setTypedRent(null) }}
              className="input"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} · {r.location} · {bedsFree(r)} of {r.capacity} beds free · {peso(r.price)}/person
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field label="Move-in date" required error={err('move_in_date')} hint="Pre-filled with the date the applicant asked for.">
          <input name="move_in_date" type="date" value={form.move_in_date} onChange={onChange} className="input" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Security deposit (₱)" error={err('deposit_amount')} hint="Amount collected. Use 0 if none.">
            <input name="deposit_amount" type="number" min="0" step="0.01" value={form.deposit_amount} onChange={onChange} className="input" />
          </Field>
          <Field label="Monthly rent (₱)" required error={err('monthly_rent')} hint="Per person. Pre-filled from the room price.">
            <input type="number" min="0" step="0.01" value={rent} onChange={(e) => setTypedRent(e.target.value)} className="input" />
          </Field>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || loading || rooms.length === 0}>
            {busy ? 'Moving in…' : 'Confirm move-in'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function Applications() {
  const [params] = useSearchParams()
  const list = useListQuery({ q: '', status: params.get('status') || '' })
  const { data, loading, error, reload } = useFetch(`/applications?${list.qs}`)
  const [modal, setModal] = useState(null) // { type, app }

  const close = () => setModal(null)
  const saved = () => { close(); reload() }
  const open = (type, app) => setModal({ type, app })

  const columns = [
    { header: '#', cell: (a) => `#${a.id}` },
    { header: 'Applicant', cell: (a) => <><p className="font-medium">{a.applicant_name}</p><p className="text-xs text-zinc-500">{a.user_email}</p></> },
    { header: 'Room', cell: (a) => <><p>{a.room_title}</p><p className="text-xs text-zinc-500">{roomType(a.room_capacity)}</p></> },
    { header: 'Move-in', cell: (a) => formatDate(a.desired_move_in_date) },
    { header: 'Submitted', cell: (a) => formatDate(a.created_at) },
    { header: 'Status', cell: (a) => <StatusBadge status={a.status} /> },
    {
      header: 'Actions', className: 'text-right',
      cell: (a) => (
        <div className="flex justify-end">
          <IconButton icon={Eye} label="View details" onClick={() => open('details', a)} />
          {a.status === 'submitted' && <IconButton icon={Check} label="Approve" onClick={() => open('approve', a)} />}
          {a.status === 'approved' && <IconButton icon={LogIn} label="Move in" onClick={() => open('movein', a)} />}
          {(a.status === 'submitted' || a.status === 'approved') && (
            <IconButton icon={X} label="Decline" danger onClick={() => open('decline', a)} />
          )}
          <IconButton icon={Trash2} label="Delete" danger onClick={() => open('delete', a)} />
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Applications" />

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t || 'all'} onClick={() => list.set('status', t)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              list.draft.status === t ? 'bg-brand-600 text-white' : 'bg-white text-zinc-600 ring-1 ring-zinc-200 hover:bg-zinc-50'
            }`}>
            {t ? label(t) : 'All'}
          </button>
        ))}
        <form onSubmit={list.submit} className="ml-auto flex gap-2">
          <input name="q" value={list.draft.q} onChange={list.onDraft} placeholder="Search applicant or room" className="input w-56" />
          <button className="btn btn-outline">Search</button>
        </form>
      </div>

      {loading && <p className="text-zinc-500">Loading…</p>}
      {error && <p className="text-red-600">{error}</p>}
      {data && (
        <>
          <DataTable columns={columns} rows={data.data} empty="No applications found." />
          <Pagination pagination={data.pagination} onPage={list.setPage} />
        </>
      )}

      {modal?.type === 'details' && <DetailsModal id={modal.app.id} onClose={close} />}
      {modal?.type === 'approve' && (
        <ConfirmModal title="Approve application?" confirmText="Approve" onClose={close} onDone={saved}
          onConfirm={() => api.patch(`/applications/${modal.app.id}/status`, { status: 'approved' })}>
          <p>Approve <strong>{modal.app.applicant_name}</strong>’s application for <strong>{modal.app.room_title}</strong>?
            You can move them in afterwards.</p>
        </ConfirmModal>
      )}
      {modal?.type === 'decline' && <DeclineModal app={modal.app} onClose={close} onSaved={saved} />}
      {modal?.type === 'movein' && <MoveInModal app={modal.app} onClose={close} onSaved={saved} />}
      {modal?.type === 'delete' && (
        <ConfirmModal title="Delete application?" confirmText="Delete" danger onClose={close} onDone={saved}
          onConfirm={() => api.delete(`/applications/${modal.app.id}`)}>
          <p>Permanently delete application #{modal.app.id} from {modal.app.applicant_name}? Applications that led to a
            tenant record cannot be deleted.</p>
        </ConfirmModal>
      )}
    </>
  )
}
