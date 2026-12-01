import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LogOut, Pencil, ReceiptText, Trash2 } from 'lucide-react'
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
import { formatDate, peso, todayStr } from '../../utils/format'

function PaymentsModal({ tenant, onClose }) {
  const { data, loading, error } = useFetch(`/tenants/${tenant.id}`)
  return (
    <Modal title={`Payments: ${tenant.tenant_name}`} onClose={onClose} wide>
      {loading && <p className="text-zinc-500">Loading…</p>}
      {error && <p className="text-red-600">{error}</p>}
      {data && (
        <DataTable
          rows={data.data.payments}
          empty="No payment records yet."
          columns={[
            { header: 'Due date', cell: (p) => formatDate(p.due_date) },
            { header: 'Amount', cell: (p) => peso(p.amount) },
            { header: 'Status', cell: (p) => <StatusBadge status={p.status} /> },
            { header: 'Paid on', cell: (p) => formatDate(p.paid_date) },
            { header: 'Method', cell: (p) => p.method || '—' },
          ]}
        />
      )}
    </Modal>
  )
}

function EditModal({ tenant, onClose, onSaved }) {
  const [form, setForm] = useState({
    move_in_date: tenant.move_in_date,
    deposit_amount: tenant.deposit_amount,
    monthly_rent: tenant.monthly_rent,
  })
  const [clientErrors, setClientErrors] = useState({})
  const { busy, error, errors, run } = useAsync()
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  const err = (n) => clientErrors[n] || errors[n]

  async function submit(e) {
    e.preventDefault()
    const v = {}
    if (!form.move_in_date) v.move_in_date = 'Choose the move-in date.'
    if (form.deposit_amount === '' || Number(form.deposit_amount) < 0) v.deposit_amount = 'Enter 0 or more.'
    if (!(Number(form.monthly_rent) > 0)) v.monthly_rent = 'Enter a monthly rent greater than 0.'
    setClientErrors(v)
    if (Object.keys(v).length) return
    const ok = await run(() => api.put(`/tenants/${tenant.id}`, {
      move_in_date: form.move_in_date,
      deposit_amount: Number(form.deposit_amount),
      monthly_rent: Number(form.monthly_rent),
    }))
    if (ok) onSaved()
  }

  return (
    <Modal title={`Edit tenant: ${tenant.tenant_name}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && !Object.keys(errors).length && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <Field label="Move-in date" required error={err('move_in_date')}>
          <input name="move_in_date" type="date" value={form.move_in_date} onChange={onChange} className="input" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Security deposit (₱)" error={err('deposit_amount')}>
            <input name="deposit_amount" type="number" min="0" step="0.01" value={form.deposit_amount} onChange={onChange} className="input" />
          </Field>
          <Field label="Monthly rent (₱)" required error={err('monthly_rent')} hint="Applies to payments you add from now on.">
            <input name="monthly_rent" type="number" min="0" step="0.01" value={form.monthly_rent} onChange={onChange} className="input" />
          </Field>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>
    </Modal>
  )
}

function MoveOutModal({ tenant, onClose, onSaved }) {
  const [date, setDate] = useState(todayStr())
  const [clientError, setClientError] = useState('')
  const { busy, error, run } = useAsync()

  async function submit(e) {
    e.preventDefault()
    if (!date) return setClientError('Choose the move-out date.')
    if (date < tenant.move_in_date) return setClientError('Move-out date cannot be before the move-in date.')
    setClientError('')
    if (await run(() => api.patch(`/tenants/${tenant.id}/move-out`, { move_out_date: date }))) onSaved()
  }

  return (
    <Modal title="Move out tenant" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm text-zinc-600">
          End <strong>{tenant.tenant_name}</strong>’s stay in <strong>{tenant.room_title}</strong>. Their bed becomes available again.
          {tenant.unpaid_count > 0 && <span className="mt-2 block font-medium text-amber-700">
            Note: this tenant still has {tenant.unpaid_count} unpaid payment{tenant.unpaid_count === 1 ? '' : 's'}.</span>}
        </p>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <Field label="Move-out date" required error={clientError} hint={`On or after ${formatDate(tenant.move_in_date)}.`}>
          <input type="date" value={date} min={tenant.move_in_date} onChange={(e) => setDate(e.target.value)} className="input" />
        </Field>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-danger" disabled={busy}>{busy ? 'Working…' : 'Confirm move-out'}</button>
        </div>
      </form>
    </Modal>
  )
}

export default function Tenants() {
  const [params] = useSearchParams()
  const list = useListQuery({ q: '', status: params.get('status') || '' })
  const { data, loading, error, reload } = useFetch(`/tenants?${list.qs}`)
  const [modal, setModal] = useState(null)

  const close = () => setModal(null)
  const saved = () => { close(); reload() }
  const open = (type, tenant) => setModal({ type, tenant })

  const columns = [
    { header: 'Tenant', cell: (t) => <><p className="font-medium">{t.tenant_name}</p><p className="text-xs text-zinc-500">{t.email}</p></> },
    { header: 'Room', cell: (t) => t.room_title },
    { header: 'Move-in', cell: (t) => formatDate(t.move_in_date) },
    { header: 'Rent / month', cell: (t) => peso(t.monthly_rent) },
    { header: 'Deposit', cell: (t) => peso(t.deposit_amount) },
    {
      header: 'Unpaid',
      cell: (t) => t.unpaid_count ? <span className="font-medium text-amber-700">{t.unpaid_count}</span> : <span className="text-zinc-400">0</span>,
    },
    { header: 'Status', cell: (t) => <StatusBadge status={t.status} /> },
    {
      header: 'Actions', className: 'text-right',
      cell: (t) => (
        <div className="flex justify-end">
          <IconButton icon={ReceiptText} label="View payments" onClick={() => open('payments', t)} />
          <IconButton icon={Pencil} label="Edit tenant" onClick={() => open('edit', t)} />
          {t.status === 'active' && <IconButton icon={LogOut} label="Move out" onClick={() => open('moveout', t)} />}
          {t.status === 'moved_out' && <IconButton icon={Trash2} label="Delete record" danger onClick={() => open('delete', t)} />}
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Tenants" />
      <p className="-mt-3 text-sm text-zinc-500">
        Tenants are added by moving an approved application in, on the Applications page.
      </p>

      <FilterBar onSubmit={list.submit} onReset={list.reset}>
        <Field label="Search" className="min-w-48 flex-1">
          <input name="q" value={list.draft.q} onChange={list.onDraft} placeholder="Tenant name or room" className="input" />
        </Field>
        <Field label="Status">
          <select name="status" value={list.draft.status} onChange={list.onInstant} className="input">
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="moved_out">Moved out</option>
          </select>
        </Field>
      </FilterBar>

      {loading && <p className="text-zinc-500">Loading…</p>}
      {error && <p className="text-red-600">{error}</p>}
      {data && (
        <>
          <DataTable columns={columns} rows={data.data} empty="No tenants found." />
          <Pagination pagination={data.pagination} onPage={list.setPage} />
        </>
      )}

      {modal?.type === 'payments' && <PaymentsModal tenant={modal.tenant} onClose={close} />}
      {modal?.type === 'edit' && <EditModal tenant={modal.tenant} onClose={close} onSaved={saved} />}
      {modal?.type === 'moveout' && <MoveOutModal tenant={modal.tenant} onClose={close} onSaved={saved} />}
      {modal?.type === 'delete' && (
        <ConfirmModal title="Delete tenant record?" confirmText="Delete" danger onClose={close} onDone={saved}
          onConfirm={() => api.delete(`/tenants/${modal.tenant.id}`)}>
          <p>Permanently delete the record of <strong>{modal.tenant.tenant_name}</strong> and all of their payment history?</p>
        </ConfirmModal>
      )}
    </>
  )
}
