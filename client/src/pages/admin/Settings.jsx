import { useState } from 'react'
import { Banknote, Smartphone } from 'lucide-react'
import api from '../../api/client'
import Field from '../../components/Field'
import PageHeader from '../../components/PageHeader'
import { useAsync } from '../../hooks/useAsync'
import { useFetch } from '../../hooks/useFetch'

const NUMBER = /^(09|\+639)\d{9}$/

function PaymentSettings({ initial }) {
  const [form, setForm] = useState(initial)
  const [touched, setTouched] = useState({})
  const [saved, setSaved] = useState(false)
  const { busy, error, errors, run } = useAsync()

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setSaved(false)
  }
  const onBlur = (e) => setTouched((t) => ({ ...t, [e.target.name]: true }))

  // Same rules as the server: a valid number, and number + name together or both empty
  const numberOk = form.gcash_number.trim() === '' || NUMBER.test(form.gcash_number.replace(/[\s-]/g, ''))
  const local = {
    gcash_number: numberOk ? '' : 'Enter a valid GCash number, like 0917 123 4567.',
    gcash_name:
      (form.gcash_number.trim() === '') !== (form.gcash_name.trim() === '')
        ? 'Enter both the GCash number and the account name, or leave both empty.'
        : '',
  }
  const shown = (name) => (touched[name] && local[name]) || errors[name]
  const gcashOn = form.gcash_number.trim() !== '' && form.gcash_name.trim() !== '' && numberOk

  async function submit(e) {
    e.preventDefault()
    setTouched({ gcash_number: true, gcash_name: true })
    if (local.gcash_number || local.gcash_name) return
    const ok = await run(async () => {
      const res = await api.put('/settings/payment', form)
      setForm(res.data.data) // the server tidies the number, e.g. +63917... -> 0917 ...
    })
    setSaved(ok)
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <form onSubmit={submit} noValidate className="card space-y-5 p-6 lg:col-span-2">
        <div>
          <h2 className="font-semibold">How tenants pay you</h2>
          <p className="text-sm text-zinc-500">
            Tenants see these details when they choose to pay. Only logged-in tenants can see them.
          </p>
        </div>

        {saved && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Saved. Tenants will see the new details right away.</p>}
        {error && !Object.keys(errors).length && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="GCash number" error={shown('gcash_number')} hint="The mobile number on your GCash account, e.g. 0917 123 4567.">
            <input name="gcash_number" value={form.gcash_number} onChange={onChange} onBlur={onBlur} maxLength={20}
              inputMode="tel" className={`input ${shown('gcash_number') ? 'border-red-400' : ''}`} />
          </Field>
          <Field label="GCash account name" error={shown('gcash_name')} hint="The name tenants will see in GCash before they send.">
            <input name="gcash_name" value={form.gcash_name} onChange={onChange} onBlur={onBlur} maxLength={60}
              className={`input ${shown('gcash_name') ? 'border-red-400' : ''}`} />
          </Field>
        </div>
        <p className="-mt-2 text-xs text-zinc-500">Leave both empty to switch GCash off. Tenants can still pay in cash.</p>

        <Field label="Note for cash payments" error={errors.cash_note}
          hint={`Optional. Where and when to hand over cash. ${form.cash_note.length}/255`}>
          <textarea name="cash_note" rows={3} maxLength={255} value={form.cash_note} onChange={onChange} className="input"
            placeholder="e.g. Hand the exact amount to the owner at the front office, 8 AM to 6 PM." />
        </Field>

        <div className="flex justify-end">
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
        </div>
      </form>

      <aside className="card space-y-3 self-start p-6">
        <h2 className="font-semibold">What tenants will see</h2>
        <div className="rounded-xl border border-zinc-200 p-3">
          <p className="flex items-center gap-2 text-sm font-semibold"><Smartphone className="h-4 w-4 text-brand-700" /> GCash</p>
          {gcashOn ? (
            <dl className="mt-2 space-y-1 text-sm">
              <div className="flex justify-between gap-2"><dt className="text-zinc-500">Name</dt><dd className="font-medium">{form.gcash_name}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-zinc-500">Number</dt><dd className="font-medium">{form.gcash_number}</dd></div>
            </dl>
          ) : (
            <p className="mt-2 text-sm text-zinc-500">Switched off. Tenants cannot choose GCash.</p>
          )}
        </div>
        <div className="rounded-xl border border-zinc-200 p-3">
          <p className="flex items-center gap-2 text-sm font-semibold"><Banknote className="h-4 w-4 text-brand-700" /> Cash</p>
          <p className="mt-2 text-sm text-zinc-600">{form.cash_note || 'Shows your address and office hours from the site settings.'}</p>
        </div>
      </aside>
    </div>
  )
}

export default function Settings() {
  const { data, loading, error } = useFetch('/settings/payment')

  return (
    <>
      <PageHeader title="Settings" />
      {loading && <p className="text-zinc-500">Loading…</p>}
      {error && <p className="text-red-600">{error}</p>}
      {data && <PaymentSettings initial={data.data} />}
    </>
  )
}
