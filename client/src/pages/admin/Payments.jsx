import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BadgeCheck, CalendarPlus, Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import api from '../../api/client'
import ConfirmModal from '../../components/ConfirmModal'
import DataTable from '../../components/DataTable'
import Field from '../../components/Field'
import FilterBar from '../../components/FilterBar'
import IconButton from '../../components/IconButton'
import Modal from '../../components/Modal'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import StatusBadge from '../../components/StatusBadge'
import { useAsync } from '../../hooks/useAsync'
import { useFetch } from '../../hooks/useFetch'
import { useListQuery } from '../../hooks/useListQuery'
import { formatDate, formatDateTime, peso, todayStr } from '../../utils/format'

const METHODS = ['Cash', 'GCash', 'Maya', 'Bank transfer']

function MethodInput({ value, onChange }) {
  return (
    <>
      <input name="method" list="payment-methods" maxLength={30} value={value} onChange={onChange} className="input" />
      <datalist id="payment-methods">{METHODS.map((m) => <option key={m} value={m} />)}</datalist>
    </>
  )
}

function AddModal({ onClose, onSaved }) {
  const { data } = useFetch('/tenants?status=active&limit=100')
  const tenants = data?.data || []
  const [form, setForm] = useState({ tenant_id: '', amount: '', due_date: todayStr(), method: '', notes: '' })
  const [clientErrors, setClientErrors] = useState({})
  const { busy, error, errors, run } = useAsync()
  const err = (n) => clientErrors[n] || errors[n]

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  function pickTenant(e) {
    const t = tenants.find((x) => String(x.id) === e.target.value)
    // Pre-fill the rent so the admin only types if it differs
    setForm({ ...form, tenant_id: e.target.value, amount: t ? t.monthly_rent : form.amount })
  }

  async function submit(e) {
    e.preventDefault()
    const v = {}
    if (!form.tenant_id) v.tenant_id = 'Choose a tenant.'
    if (!(Number(form.amount) > 0)) v.amount = 'Enter an amount greater than 0.'
    if (!form.due_date) v.due_date = 'Choose the due date.'
    setClientErrors(v)
    if (Object.keys(v).length) return
    const ok = await run(() => api.post('/payments', { ...form, tenant_id: Number(form.tenant_id), amount: Number(form.amount) }))
    if (ok) onSaved()
  }

  return (
    <Modal title="Add payment" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && !Object.keys(errors).length && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <Field label="Tenant" required error={err('tenant_id')} hint="Only active tenants are listed.">
          <select name="tenant_id" value={form.tenant_id} onChange={pickTenant} className="input">
            <option value="">Select a tenant…</option>
            {tenants.map((t) => <option key={t.id} value={t.id}>{t.tenant_name} — {t.room_title}</option>)}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount (₱)" required error={err('amount')}>
            <input name="amount" type="number" min="0" step="0.01" value={form.amount} onChange={onChange} className="input" />
          </Field>
          <Field label="Due date" required error={err('due_date')}>
            <input name="due_date" type="date" value={form.due_date} onChange={onChange} className="input" />
          </Field>
        </div>
        <Field label="Notes" error={err('notes')} hint="Optional, up to 255 characters.">
          <input name="notes" maxLength={255} value={form.notes} onChange={onChange} className="input" />
        </Field>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Add payment'}</button>
        </div>
      </form>
    </Modal>
  )
}

function EditModal({ payment, onClose, onSaved }) {
  const [form, setForm] = useState({
    amount: payment.amount,
    due_date: payment.due_date,
    status: payment.status,
    paid_date: payment.paid_date || todayStr(),
    method: payment.method || '',
    notes: payment.notes || '',
  })
  const [clientErrors, setClientErrors] = useState({})
  const { busy, error, errors, run } = useAsync()
  const err = (n) => clientErrors[n] || errors[n]
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    const v = {}
    if (!(Number(form.amount) > 0)) v.amount = 'Enter an amount greater than 0.'
    if (!form.due_date) v.due_date = 'Choose the due date.'
    if (form.status === 'paid' && !form.paid_date) v.paid_date = 'Choose the date it was paid.'
    setClientErrors(v)
    if (Object.keys(v).length) return
    const body = { ...form, amount: Number(form.amount) }
    if (form.status !== 'paid') delete body.paid_date
    if (await run(() => api.put(`/payments/${payment.id}`, body))) onSaved()
  }

  return (
    <Modal title={`Edit payment #${payment.id}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm text-zinc-500">{payment.tenant_name} · {payment.room_title}</p>
        {error && !Object.keys(errors).length && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount (₱)" required error={err('amount')}>
            <input name="amount" type="number" min="0" step="0.01" value={form.amount} onChange={onChange} className="input" />
          </Field>
          <Field label="Due date" required error={err('due_date')}>
            <input name="due_date" type="date" value={form.due_date} onChange={onChange} className="input" />
          </Field>
          <Field label="Status" hint="Unpaid turns overdue by itself after the due date.">
            <select name="status" value={form.status} onChange={onChange} className="input">
              <option value="unpaid">Unpaid</option>
              <option value="overdue">Overdue</option>
              <option value="pending">Waiting for confirmation</option>
              <option value="paid">Paid</option>
            </select>
          </Field>
          {form.status === 'paid' && (
            <Field label="Paid on" required error={err('paid_date')}>
              <input name="paid_date" type="date" value={form.paid_date} onChange={onChange} className="input" />
            </Field>
          )}
        </div>
        <Field label="Method" error={err('method')} hint="Pick one or type your own."><MethodInput value={form.method} onChange={onChange} /></Field>
        <Field label="Notes" error={err('notes')}>
          <input name="notes" maxLength={255} value={form.notes} onChange={onChange} className="input" />
        </Field>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>
    </Modal>
  )
}

function PayModal({ payment, onClose, onSaved }) {
  const [form, setForm] = useState({ paid_date: todayStr(), method: '' })
  const [clientError, setClientError] = useState('')
  const { busy, error, run } = useAsync()
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    if (!form.paid_date) return setClientError('Choose the date it was paid.')
    setClientError('')
    if (await run(() => api.patch(`/payments/${payment.id}/pay`, form))) onSaved()
  }

  return (
    <Modal title="Mark as paid" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm text-zinc-600">
          <strong>{payment.tenant_name}</strong> · {peso(payment.amount)} · due {formatDate(payment.due_date)}
        </p>
        <p className="rounded-lg bg-zinc-50 p-3 text-xs text-zinc-500">
          Use this when you received the money without the tenant reporting it first (for example, cash handed over in person).
        </p>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <Field label="Paid on" required error={clientError}>
          <input name="paid_date" type="date" value={form.paid_date} onChange={onChange} className="input" />
        </Field>
        <Field label="Method" hint="Optional. Pick one or type your own."><MethodInput value={form.method} onChange={onChange} /></Field>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Mark as paid'}</button>
        </div>
      </form>
    </Modal>
  )
}

// The tenant said "I paid" and the owner says "I did not receive it"
function RejectModal({ payment, onClose, onSaved }) {
  const [reason, setReason] = useState('')
  const { busy, error, run } = useAsync()

  async function submit(e) {
    e.preventDefault()
    if (await run(() => api.post(`/payments/${payment.id}/reject`, { reason: reason.trim() || undefined }))) onSaved()
  }

  return (
    <Modal title="I did not receive this payment" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-zinc-600">
          <strong>{payment.tenant_name}</strong> reported a {payment.method} payment of {peso(payment.amount)}
          {payment.reference_no ? <> (ref <strong>{payment.reference_no}</strong>)</> : null}. It goes back to unpaid and
          they can try again.
        </p>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <Field label="Reason (optional)" hint={`The tenant sees this. ${reason.length}/255`}>
          <textarea rows={3} maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} className="input"
            placeholder="e.g. The reference number was not found, or the amount was short." />
        </Field>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-danger" disabled={busy}>{busy ? 'Saving…' : 'Reject payment'}</button>
        </div>
      </form>
    </Modal>
  )
}

function GenerateModal({ onClose, onSaved }) {
  const [month, setMonth] = useState(todayStr().slice(0, 7))
  const [result, setResult] = useState('')
  const [clientError, setClientError] = useState('')
  const { busy, error, run } = useAsync()

  async function submit(e) {
    e.preventDefault()
    if (!month) return setClientError('Choose a month.')
    setClientError('')
    await run(async () => {
      const res = await api.post('/payments/generate', { month })
      setResult(res.data.message)
    })
  }

  return (
    <Modal title="Generate monthly rent" onClose={result ? onSaved : onClose}>
      {result ? (
        <div className="space-y-4">
          <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{result}</p>
          <div className="flex justify-end"><button className="btn btn-primary" onClick={onSaved}>Done</button></div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <p className="text-sm text-zinc-600">
            Creates a rent record for <strong>every active tenant</strong> for the month you choose, due on the day of the month they moved in.
            Tenants who already have a record for that month are skipped, so it is safe to run twice.
          </p>
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <Field label="Month" required error={clientError}>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="input" />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Generating…' : 'Generate'}</button>
          </div>
        </form>
      )}
    </Modal>
  )
}

export default function Payments() {
  const [params] = useSearchParams()
  const list = useListQuery({ status: params.get('status') || '', month: '' })
  const { data, loading, error, reload } = useFetch(`/payments?${list.qs}`)
  const { data: waiting, reload: reloadWaiting } = useFetch('/payments?status=pending&limit=1')
  const [modal, setModal] = useState(null)

  const close = () => setModal(null)
  const saved = () => { close(); reload(); reloadWaiting() }
  const open = (type, payment) => setModal({ type, payment })
  const waitingCount = waiting?.pagination.total || 0

  const columns = [
    { header: 'Due date', cell: (p) => <span className="whitespace-nowrap">{formatDate(p.due_date)}</span> },
    { header: 'Tenant', cell: (p) => <><p className="font-medium">{p.tenant_name}</p><p className="text-xs text-zinc-500">{p.room_title}</p></> },
    { header: 'Amount', cell: (p) => <span className="whitespace-nowrap">{peso(p.amount)}</span> },
    {
      header: 'Status',
      cell: (p) => (
        <>
          <StatusBadge status={p.status} />
          {p.reject_reason && p.status !== 'paid' && <p className="mt-1 max-w-48 text-xs text-amber-700">Rejected: {p.reject_reason}</p>}
        </>
      ),
    },
    {
      header: 'Payment',
      cell: (p) => p.status === 'pending' ? (
        <>
          <p className="font-medium">{p.method}</p>
          <p className="text-xs text-zinc-500">{p.reference_no ? `Ref ${p.reference_no}` : 'Paid in cash'}</p>
          <p className="text-xs text-zinc-500">Sent {formatDateTime(p.submitted_at)}</p>
        </>
      ) : p.paid_date ? (
        <>{formatDate(p.paid_date)}{p.method && <p className="text-xs text-zinc-500">{p.method}{p.reference_no ? ` · Ref ${p.reference_no}` : ''}</p>}</>
      ) : '—',
    },
    {
      header: 'Actions', className: 'text-right',
      cell: (p) => (
        <div className="flex justify-end">
          {p.status === 'pending' && <IconButton icon={Check} label="Confirm: I received it" onClick={() => open('confirm', p)} />}
          {p.status === 'pending' && <IconButton icon={X} label="Reject: I did not receive it" danger onClick={() => open('reject', p)} />}
          {(p.status === 'unpaid' || p.status === 'overdue') && <IconButton icon={BadgeCheck} label="Mark as paid" onClick={() => open('pay', p)} />}
          <IconButton icon={Pencil} label="Edit payment" onClick={() => open('edit', p)} />
          <IconButton icon={Trash2} label="Delete payment" danger onClick={() => open('delete', p)} />
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Payments">
        <button className="btn btn-outline" onClick={() => setModal({ type: 'generate' })}><CalendarPlus className="h-4 w-4" /> Generate monthly rent</button>
        <button className="btn btn-primary" onClick={() => setModal({ type: 'add' })}><Plus className="h-4 w-4" /> Add payment</button>
      </PageHeader>

      {waitingCount > 0 && list.draft.status !== 'pending' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-300 bg-sky-50 p-4">
          <p className="text-sm text-sky-900">
            <strong>{waitingCount} payment{waitingCount === 1 ? '' : 's'}</strong> waiting for your confirmation.
          </p>
          <button className="btn btn-outline" onClick={() => list.set('status', 'pending')}>Review them</button>
        </div>
      )}

      <FilterBar onSubmit={list.submit} onReset={list.reset}>
        <Field label="Status">
          <select name="status" value={list.draft.status} onChange={list.onInstant} className="input">
            <option value="">All</option>
            <option value="pending">Waiting for confirmation</option>
            <option value="unpaid">Unpaid</option>
            <option value="overdue">Overdue</option>
            <option value="paid">Paid</option>
          </select>
        </Field>
        <Field label="Due month">
          <input name="month" type="month" value={list.draft.month} onChange={list.onInstant} className="input" />
        </Field>
      </FilterBar>

      {loading && <p className="text-zinc-500">Loading…</p>}
      {error && <p className="text-red-600">{error}</p>}
      {data && (
        <>
          <DataTable columns={columns} rows={data.data} empty="No payments found." />
          <Pagination pagination={data.pagination} onPage={list.setPage} />
        </>
      )}

      {modal?.type === 'add' && <AddModal onClose={close} onSaved={saved} />}
      {modal?.type === 'generate' && <GenerateModal onClose={close} onSaved={saved} />}
      {modal?.type === 'edit' && <EditModal payment={modal.payment} onClose={close} onSaved={saved} />}
      {modal?.type === 'pay' && <PayModal payment={modal.payment} onClose={close} onSaved={saved} />}
      {modal?.type === 'reject' && <RejectModal payment={modal.payment} onClose={close} onSaved={saved} />}
      {modal?.type === 'confirm' && (
        <ConfirmModal title="Confirm this payment?" confirmText="Yes, I received it" onClose={close} onDone={saved}
          onConfirm={() => api.post(`/payments/${modal.payment.id}/confirm`)}>
          <p>
            <strong>{modal.payment.tenant_name}</strong> says they paid <strong>{peso(modal.payment.amount)}</strong> by{' '}
            <strong>{modal.payment.method}</strong>
            {modal.payment.reference_no ? <> (ref <strong>{modal.payment.reference_no}</strong>)</> : null}. Only confirm it
            after you have checked that the money arrived. It will be marked as paid.
          </p>
        </ConfirmModal>
      )}
      {modal?.type === 'delete' && (
        <ConfirmModal title="Delete payment?" confirmText="Delete" danger onClose={close} onDone={saved}
          onConfirm={() => api.delete(`/payments/${modal.payment.id}`)}>
          <p>Permanently delete the {peso(modal.payment.amount)} payment due {formatDate(modal.payment.due_date)} for {modal.payment.tenant_name}?</p>
        </ConfirmModal>
      )}
    </>
  )
}
