import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Banknote, Check, Copy, Smartphone } from 'lucide-react'
import api from '../../api/client'
import ConfirmModal from '../../components/ConfirmModal'
import Field from '../../components/Field'
import Modal from '../../components/Modal'
import StatusBadge from '../../components/StatusBadge'
import { useAsync } from '../../hooks/useAsync'
import { useFetch } from '../../hooks/useFetch'
import { SITE } from '../../content/site'
import { formatDate, formatDateTime, peso } from '../../utils/format'

const REFERENCE = /^[A-Za-z0-9 -]{6,40}$/
const REFERENCE_ERROR = 'Enter the reference number from your GCash receipt (6 to 40 letters or numbers).'

// Step 1: choose how to pay. Step 2: see where to send it. Step 3: tell the owner you paid.
function PayModal({ payment, settings, onClose, onDone }) {
  const [method, setMethod] = useState(null) // 'gcash' | 'cash'
  const [reference, setReference] = useState('')
  const [touched, setTouched] = useState(false)
  const [copied, setCopied] = useState(false)
  const { busy, error, errors, run } = useAsync()

  const gcashReady = Boolean(settings.gcash_number)
  const referenceError = method === 'gcash' && !REFERENCE.test(reference.trim()) ? REFERENCE_ERROR : ''
  const shownReferenceError = (touched && referenceError) || errors.reference_no
  const canSubmit = method === 'cash' || (method === 'gcash' && gcashReady)

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(settings.gcash_number.replace(/\s/g, ''))
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* copying is only a convenience */
    }
  }

  async function submit(e) {
    e.preventDefault()
    if (!canSubmit) return
    if (referenceError) {
      setTouched(true)
      return
    }
    const body = { method }
    if (method === 'gcash') body.reference_no = reference.trim()
    if (await run(() => api.post(`/payments/${payment.id}/submit`, body))) onDone()
  }

  const choice = (value, Icon, title, text) => (
    <button
      type="button"
      onClick={() => setMethod(value)}
      aria-pressed={method === value}
      className={`flex flex-1 items-start gap-3 rounded-xl border-2 p-4 text-left transition ${
        method === value ? 'border-brand-600 bg-brand-50' : 'border-zinc-200 hover:border-zinc-300'
      }`}
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${method === value ? 'text-brand-700' : 'text-zinc-400'}`} />
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-xs text-zinc-500">{text}</span>
      </span>
    </button>
  )

  return (
    <Modal title="Pay your rent" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="rounded-lg bg-zinc-50 p-3 text-sm text-zinc-600">
          <strong>{peso(payment.amount)}</strong> for {payment.room_title}, due {formatDate(payment.due_date)}.
        </p>

        {payment.reject_reason && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            <strong>Your last payment was not confirmed.</strong> {payment.reject_reason}
          </p>
        )}
        {error && !Object.keys(errors).length && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <div>
          <p className="label">How will you pay?</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            {choice('gcash', Smartphone, 'GCash', 'Send it to the owner’s GCash')}
            {choice('cash', Banknote, 'Cash', 'Hand it to the owner')}
          </div>
        </div>

        {method === 'gcash' && !gcashReady && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            The owner has not set up a GCash account yet. Please pay in cash, or ask the owner.
          </p>
        )}

        {method === 'gcash' && gcashReady && (
          <div className="space-y-3">
            <div className="space-y-2 rounded-xl border border-brand-200 bg-brand-50 p-4">
              <p className="text-sm font-medium text-zinc-800">
                Send exactly <strong>{peso(payment.amount)}</strong> to this GCash account:
              </p>
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-zinc-500">Account name</dt>
                  <dd className="font-semibold">{settings.gcash_name}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-zinc-500">GCash number</dt>
                  <dd className="flex items-center gap-2 font-semibold">
                    {settings.gcash_number}
                    <button type="button" onClick={copyNumber}
                      className="inline-flex items-center gap-1 rounded-md border border-brand-300 bg-white px-2 py-0.5 text-xs font-medium text-brand-700 hover:bg-brand-100">
                      {copied ? <><Check className="h-3 w-3" /> Copied</> : <><Copy className="h-3 w-3" /> Copy</>}
                    </button>
                  </dd>
                </div>
              </dl>
            </div>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-zinc-600">
              <li>Open GCash and choose <strong>Send Money</strong>.</li>
              <li>Enter the number above and the exact amount.</li>
              <li>After sending, find the <strong>Ref. No.</strong> on your receipt.</li>
              <li>Type it below and press “I’ve sent the payment”.</li>
            </ol>
            <Field label="GCash reference number" required error={shownReferenceError}
              hint="The Ref. No. on your GCash receipt (usually 13 digits). The owner uses it to check your payment.">
              <input value={reference} onChange={(e) => setReference(e.target.value)} onBlur={() => setTouched(true)}
                maxLength={40} inputMode="numeric" autoComplete="off"
                className={`input ${shownReferenceError ? 'border-red-400' : ''}`} />
            </Field>
          </div>
        )}

        {method === 'cash' && (
          <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-700">
            <p>Hand exactly <strong>{peso(payment.amount)}</strong> to the owner.</p>
            <p className="text-zinc-600">
              {settings.cash_note || `${SITE.address}. Office hours: ${SITE.hours}.`}
            </p>
            <p className="text-xs text-zinc-500">Press “I’ve paid in cash” after you hand it over.</p>
          </div>
        )}

        {method && (
          <p className="text-xs text-zinc-500">
            After you send this, your payment shows as <strong>Waiting for confirmation</strong> until the owner
            confirms that the money arrived.
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy || !canSubmit}>
            {busy ? 'Sending…' : method === 'cash' ? 'I’ve paid in cash' : 'I’ve sent the payment'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function MyPayments() {
  const { data, loading, error, reload } = useFetch('/payments/mine')
  const { data: settings } = useFetch('/settings/payment')
  const [modal, setModal] = useState(null) // { type: 'pay' | 'cancel', payment }
  const [notice, setNotice] = useState('')

  if (loading) return <p className="text-zinc-500">Loading…</p>
  if (error) return <p className="text-red-600">{error}</p>

  const payments = data.data
  const owed = payments.filter((p) => p.status === 'unpaid' || p.status === 'overdue')
  const waiting = payments.filter((p) => p.status === 'pending')
  const totalDue = owed.reduce((sum, p) => sum + Number(p.amount), 0)
  const waitingTotal = waiting.reduce((sum, p) => sum + Number(p.amount), 0)
  const overdue = owed.filter((p) => p.status === 'overdue').length
  const nextDue = owed.map((p) => p.due_date).sort()[0]

  const close = () => setModal(null)
  const done = (message) => { close(); setNotice(message); reload() }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My payments</h1>

      {notice && (
        <p className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>
      )}

      {payments.length === 0 ? (
        <div className="card space-y-3 p-8 text-center">
          <p className="text-zinc-500">No payment records yet. Your rent will appear here once you have moved in.</p>
          <Link to="/my-applications" className="btn btn-outline">View my applications</Link>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card p-5">
              <p className="text-sm text-zinc-500">Amount to pay</p>
              <p className="mt-1 text-2xl font-bold">{peso(totalDue)}</p>
            </div>
            <div className="card p-5">
              <p className="text-sm text-zinc-500">Next due date</p>
              <p className="mt-1 text-2xl font-bold">{nextDue ? formatDate(nextDue) : '—'}</p>
            </div>
            <div className={`card p-5 ${overdue ? 'border-red-300 bg-red-50' : ''}`}>
              <p className="text-sm text-zinc-500">Overdue payments</p>
              <p className={`mt-1 text-2xl font-bold ${overdue ? 'text-red-700' : ''}`}>{overdue}</p>
            </div>
            <div className={`card p-5 ${waiting.length ? 'border-sky-300 bg-sky-50' : ''}`}>
              <p className="text-sm text-zinc-500">Waiting for confirmation</p>
              <p className="mt-1 text-2xl font-bold">{waiting.length}</p>
              {waiting.length > 0 && <p className="text-xs text-zinc-500">{peso(waitingTotal)} sent to the owner</p>}
            </div>
          </div>

          <div className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-zinc-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Due date</th>
                  <th className="px-4 py-3 font-medium">Room</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Details</th>
                  <th className="px-4 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="whitespace-nowrap px-4 py-3">{formatDate(p.due_date)}</td>
                    <td className="px-4 py-3">{p.room_title}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium">{peso(p.amount)}</td>
                    <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                    <td className="px-4 py-3 text-xs text-zinc-600">
                      {p.status === 'pending' && (
                        <>
                          <p className="font-medium text-zinc-800">
                            {p.method}{p.reference_no ? ` · Ref ${p.reference_no}` : ''}
                          </p>
                          <p>Sent {formatDateTime(p.submitted_at)}</p>
                          <p className="text-sky-700">Waiting for the owner to confirm.</p>
                        </>
                      )}
                      {p.status === 'paid' && (
                        <>
                          <p className="font-medium text-zinc-800">Paid {formatDate(p.paid_date)}</p>
                          {p.method && <p>{p.method}</p>}
                        </>
                      )}
                      {(p.status === 'unpaid' || p.status === 'overdue') && p.reject_reason && (
                        <p className="text-amber-700"><strong>Not confirmed:</strong> {p.reject_reason}</p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {(p.status === 'unpaid' || p.status === 'overdue') && (
                        <button className="btn btn-primary" onClick={() => setModal({ type: 'pay', payment: p })}>Pay now</button>
                      )}
                      {p.status === 'pending' && (
                        <button className="text-xs font-medium text-zinc-500 hover:text-red-700 hover:underline"
                          onClick={() => setModal({ type: 'cancel', payment: p })}>
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-zinc-500">
            A payment is only marked <strong>Paid</strong> after the owner confirms that the money arrived.
          </p>
        </>
      )}

      {modal?.type === 'pay' && (
        <PayModal
          payment={modal.payment}
          settings={settings?.data || { gcash_number: '', gcash_name: '', cash_note: '' }}
          onClose={close}
          onDone={() => done('Sent! The owner will confirm your payment. It shows as “Waiting for confirmation” until then.')}
        />
      )}
      {modal?.type === 'cancel' && (
        <ConfirmModal title="Cancel this payment report?" confirmText="Yes, cancel it" danger onClose={close}
          onDone={() => done('The payment report was cancelled. You can pay again when you are ready.')}
          onConfirm={() => api.post(`/payments/${modal.payment.id}/cancel`)}>
          <p>Use this if you made a mistake, for example a wrong reference number. The {peso(modal.payment.amount)} rent
            goes back to unpaid and you can report it again.</p>
        </ConfirmModal>
      )}
    </div>
  )
}
