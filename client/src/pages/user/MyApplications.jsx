import { Link } from 'react-router-dom'
import StatusBadge from '../../components/StatusBadge'
import StatusTracker from '../../components/StatusTracker'
import { useFetch } from '../../hooks/useFetch'
import { formatDate, peso } from '../../utils/format'

export default function MyApplications() {
  const { data, loading, error } = useFetch('/applications/mine')

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My applications</h1>

      {loading && <p className="text-zinc-500">Loading…</p>}
      {error && <p className="text-red-600">{error}</p>}
      {data && data.data.length === 0 && (
        <div className="card space-y-3 p-8 text-center">
          <p className="text-zinc-500">You have not applied for a room yet.</p>
          <Link to="/rooms?status=vacant" className="btn btn-primary">Browse vacant rooms</Link>
        </div>
      )}

      <div className="space-y-4">
        {data?.data.map((app) => (
          <Link key={app.id} to={`/my-applications/${app.id}`} className="card block space-y-4 p-5 transition hover:shadow-md">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">{app.room_title}</h2>
                <p className="text-sm text-zinc-500">
                  {app.room_location} · {peso(app.room_price)} per person/month
                </p>
              </div>
              <StatusBadge status={app.status} />
            </div>
            <StatusTracker status={app.status} />
            <p className="text-xs text-zinc-500">
              Submitted {formatDate(app.created_at)} · Desired move-in {formatDate(app.desired_move_in_date)}
            </p>
          </Link>
        ))}
      </div>
    </div>
  )
}
