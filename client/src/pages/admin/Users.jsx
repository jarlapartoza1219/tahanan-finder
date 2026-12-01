import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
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
import { useAuth } from '../../context/useAuth'
import { useAsync } from '../../hooks/useAsync'
import { useFetch } from '../../hooks/useFetch'
import { useListQuery } from '../../hooks/useListQuery'
import { formatDate, label } from '../../utils/format'

const PHONE = /^[0-9+\-\s]{7,20}$/
const PASSWORD_HINT = 'At least 8 characters, with a letter and a number.'
const passwordOk = (v) => v.length >= 8 && v.length <= 72 && /[A-Za-z]/.test(v) && /[0-9]/.test(v)

function UserFormModal({ target, onClose, onSaved }) {
  const { user: me } = useAuth()
  const editing = Boolean(target)
  const isSelf = editing && target.id === me.id
  const [form, setForm] = useState({
    full_name: target?.full_name || '',
    email: target?.email || '',
    password: '',
    phone: target?.phone || '',
    role: target?.role || 'user',
    user_type: target?.user_type || 'student',
    is_active: target ? Boolean(target.is_active) : true,
  })
  const [clientErrors, setClientErrors] = useState({})
  const { busy, error, errors, run } = useAsync()
  const err = (n) => clientErrors[n] || errors[n]
  const onChange = (e) => {
    const { name, type, checked, value } = e.target
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value })
  }

  async function submit(e) {
    e.preventDefault()
    const v = {}
    if (form.full_name.trim().length < 2) v.full_name = 'Enter a full name (at least 2 characters).'
    if (!editing && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) v.email = 'Enter a valid email.'
    if (form.phone.trim() && !PHONE.test(form.phone.trim())) v.phone = 'Use 7 to 20 characters: digits, +, - or spaces.'
    if (!editing && !passwordOk(form.password)) v.password = PASSWORD_HINT
    if (editing && form.password && !passwordOk(form.password)) v.password = PASSWORD_HINT
    setClientErrors(v)
    if (Object.keys(v).length) return

    const userType = form.role === 'admin' ? null : form.user_type
    let request
    if (editing) {
      const body = {
        full_name: form.full_name, phone: form.phone.trim() || null,
        role: form.role, user_type: userType, is_active: form.is_active,
      }
      if (form.password) body.password = form.password
      request = () => api.put(`/users/${target.id}`, body)
    } else {
      const body = {
        full_name: form.full_name, email: form.email, password: form.password,
        role: form.role, user_type: userType,
      }
      if (form.phone.trim()) body.phone = form.phone.trim()
      request = () => api.post('/users', body)
    }
    if (await run(request)) onSaved()
  }

  return (
    <Modal title={editing ? `Edit ${target.full_name}` : 'Add user'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && !Object.keys(errors).length && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <Field label="Full name" required error={err('full_name')}>
          <input name="full_name" value={form.full_name} onChange={onChange} maxLength={100} className="input" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" required={!editing} error={err('email')} hint={editing ? 'Email cannot be changed.' : 'Used to log in.'}>
            <input name="email" type="email" value={form.email} onChange={onChange} maxLength={150} disabled={editing} className="input disabled:bg-zinc-100" />
          </Field>
          <Field label="Phone" error={err('phone')} hint="Optional. Digits, +, - or spaces.">
            <input name="phone" value={form.phone} onChange={onChange} maxLength={20} className="input" />
          </Field>
        </div>
        <Field label={editing ? 'New password' : 'Password'} required={!editing} error={err('password')}
          hint={editing ? `Leave blank to keep the current password. ${PASSWORD_HINT}` : PASSWORD_HINT}>
          <input name="password" type="password" autoComplete="new-password" maxLength={72} value={form.password} onChange={onChange} className="input" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Role" required error={err('role')} hint={isSelf ? 'You cannot change your own role.' : 'Admins can manage everything.'}>
            <select name="role" value={form.role} onChange={onChange} disabled={isSelf} className="input disabled:bg-zinc-100">
              <option value="user">User (applicant / tenant)</option>
              <option value="admin">Admin</option>
            </select>
          </Field>
          {form.role === 'user' && (
            <Field label="Type" error={err('user_type')}>
              <select name="user_type" value={form.user_type} onChange={onChange} className="input">
                <option value="student">Student</option>
                <option value="worker">Worker</option>
              </select>
            </Field>
          )}
        </div>
        {editing && (
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="is_active" checked={form.is_active} onChange={onChange} disabled={isSelf} className="mt-0.5 h-4 w-4 accent-brand-600" />
            <span>
              Account is active
              <span className="block text-xs text-zinc-500">
                {isSelf ? 'You cannot deactivate yourself.' : 'Deactivated users cannot log in. Use this instead of deleting users who have tenant records.'}
              </span>
            </span>
          </label>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save user'}</button>
        </div>
      </form>
    </Modal>
  )
}

export default function Users() {
  const { user: me } = useAuth()
  const list = useListQuery({ q: '', role: '', is_active: '' })
  const { data, loading, error, reload } = useFetch(`/users?${list.qs}`)
  const [modal, setModal] = useState(null)

  const close = () => setModal(null)
  const saved = () => { close(); reload() }

  const columns = [
    { header: 'Name', cell: (u) => <><p className="font-medium">{u.full_name}{u.id === me.id && <span className="ml-2 text-xs text-zinc-400">(you)</span>}</p><p className="text-xs text-zinc-500">{u.email}</p></> },
    { header: 'Role', cell: (u) => <StatusBadge status={u.role} /> },
    { header: 'Type', cell: (u) => label(u.user_type) || '—' },
    { header: 'Phone', cell: (u) => u.phone || '—' },
    { header: 'Account', cell: (u) => <StatusBadge status={u.is_active ? 'active' : 'inactive'} /> },
    { header: 'Joined', cell: (u) => formatDate(u.created_at) },
    {
      header: 'Actions', className: 'text-right',
      cell: (u) => (
        <div className="flex justify-end">
          <IconButton icon={Pencil} label="Edit user" onClick={() => setModal({ type: 'form', target: u })} />
          {u.id !== me.id && <IconButton icon={Trash2} label="Delete user" danger onClick={() => setModal({ type: 'delete', target: u })} />}
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Users">
        <button className="btn btn-primary" onClick={() => setModal({ type: 'form' })}><Plus className="h-4 w-4" /> Add user</button>
      </PageHeader>

      <FilterBar onSubmit={list.submit} onReset={list.reset}>
        <Field label="Search" className="min-w-48 flex-1">
          <input name="q" value={list.draft.q} onChange={list.onDraft} placeholder="Name or email" className="input" />
        </Field>
        <Field label="Role">
          <select name="role" value={list.draft.role} onChange={list.onInstant} className="input">
            <option value="">All</option>
            <option value="admin">Admin</option>
            <option value="user">User</option>
          </select>
        </Field>
        <Field label="Account">
          <select name="is_active" value={list.draft.is_active} onChange={list.onInstant} className="input">
            <option value="">All</option>
            <option value="1">Active</option>
            <option value="0">Inactive</option>
          </select>
        </Field>
      </FilterBar>

      {loading && <p className="text-zinc-500">Loading…</p>}
      {error && <p className="text-red-600">{error}</p>}
      {data && (
        <>
          <DataTable columns={columns} rows={data.data} empty="No users found." />
          <Pagination pagination={data.pagination} onPage={list.setPage} />
        </>
      )}

      {modal?.type === 'form' && <UserFormModal target={modal.target} onClose={close} onSaved={saved} />}
      {modal?.type === 'delete' && (
        <ConfirmModal title="Delete user?" confirmText="Delete user" danger onClose={close} onDone={saved}
          onConfirm={() => api.delete(`/users/${modal.target.id}`)}>
          <p>Permanently delete <strong>{modal.target.full_name}</strong> and their applications? Users who have a tenant
            record cannot be deleted. Deactivate them instead.</p>
        </ConfirmModal>
      )}
    </>
  )
}
