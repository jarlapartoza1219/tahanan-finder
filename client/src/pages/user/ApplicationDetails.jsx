import { Link, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import StatusBadge from '../../components/StatusBadge'
import StatusTracker from '../../components/StatusTracker'
import { useFetch } from '../../hooks/useFetch'
import { formatDate, formatDateTime, peso } from '../../utils/format'

const MESSAGES = {
  submitted: 'Your application is waiting for the owner to review it.',
  approved: 'Good news, your application is approved. The owner will contact you about moving in.',
  moved_in: 'You have moved in. You can follow your rent payments on the payments page.',
  declined: 'Unfortunately, this application was declined.',
}

export default function ApplicationDetails() {
  const { id } = useParams()
  const location = useLocation()
  const { data, loading, error } = useFetch(`/applications/${id}`)

  if (loading) return <p className="text-zinc-500">Loading…</p>
  if (error) {
    return (
      <div className="space-y-4">
        <p className="text-red-600">{error}</p>
        <Link to="/my-applications" className="btn btn-outline">Back to my applications</Link>
      </div>
    )
  }

  const app = data.data
  const rows = [
    ['Applicant', app.applicant_name],
    ['Mobile number', app.phone],
    ['School / workplace', app.school_or_workplace],
    ['Emergency contact', `${app.emergency_contact_name} (${app.emergency_contact_phone})`],
    ['Desired move-in', formatDate(app.desired_move_in_date)],
    ['Terms accepted', formatDateTime(app.terms_accepted_at)],
  ]

  return (
    <div className="space-y-6">
      <Link to="/my-applications" className="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> My applications
      </Link>

      {location.state?.submitted && (
        <p className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
          Application submitted! You can come back to this page anytime to track its status.
        </p>
      )}

      <div className="card space-y-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold">{app.room_title}</h1>
            <p className="text-sm text-zinc-500">{app.room_location} · {peso(app.room_price)} per person/month</p>
          </div>
          <StatusBadge status={app.status} />
        </div>

        <StatusTracker status={app.status} />

        <p className="text-sm text-zinc-700">{MESSAGES[app.status]}</p>
        {app.status === 'declined' && app.decline_reason && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Reason: {app.decline_reason}</p>
        )}
        {app.status === 'moved_in' && (
          <Link to="/my-payments" className="btn btn-primary">View my payments</Link>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="mb-3 font-semibold">Your application</h2>
          <dl className="space-y-2 text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-zinc-500">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {app.message && <p className="mt-4 whitespace-pre-line rounded-lg bg-zinc-50 p-3 text-sm text-zinc-600">{app.message}</p>}
        </div>

        <div className="card p-6">
          <h2 className="mb-3 font-semibold">History</h2>
          <ol className="space-y-4 border-l-2 border-zinc-200 pl-5">
            {app.history.map((h, i) => (
              <li key={i} className="relative">
                <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-brand-500" />
                <StatusBadge status={h.new_status} />
                {h.note && <p className="mt-1 text-sm text-zinc-600">{h.note}</p>}
                <p className="mt-0.5 text-xs text-zinc-500">
                  {formatDateTime(h.created_at)}{h.changed_by_name ? ` · ${h.changed_by_name}` : ''}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  )
}
