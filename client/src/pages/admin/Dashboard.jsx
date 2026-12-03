import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import ActionBadge from '../../components/ActionBadge'
import DataTable from '../../components/DataTable'
import StatusBadge from '../../components/StatusBadge'
import { useFetch } from '../../hooks/useFetch'
import { formatDate, formatDateTime, peso } from '../../utils/format'

// The chart library is big, so it is only downloaded when an admin opens this page
const DashboardCharts = lazy(() => import('../../components/DashboardCharts'))

const TONES = {
  brand: 'text-brand-700',
  sky: 'text-sky-700',
  amber: 'text-amber-700',
  red: 'text-red-700',
  neutral: 'text-zinc-800',
}

function StatCard({ label, value, sub, to, tone = 'neutral', alert = false }) {
  return (
    <Link
      to={to}
      className={`card block p-5 transition hover:shadow-md ${alert ? 'border-red-300 bg-red-50' : ''}`}
    >
      <p className="text-sm text-zinc-500">{label}</p>
      <p className={`mt-1 text-3xl font-bold ${TONES[tone]}`}>{value}</p>
      <p className="mt-1 text-xs text-zinc-500">{sub}</p>
    </Link>
  )
}

// Layout follows the usual dashboard order: cards, charts, progress bars, tables last
export default function Dashboard() {
  const { data, loading, error } = useFetch('/dashboard/summary')
  const { data: charts, error: chartsError } = useFetch('/dashboard/charts')

  if (loading) return <p className="text-zinc-500">Loading dashboard…</p>
  if (error) return <p className="text-red-600">{error}</p>

  const { rooms, beds, applications, tenants, payments, recent_applications: recent, recent_activity: activity } = data.data
  const pct = (n) => (beds.total ? `${(n / beds.total) * 100}%` : '0%')
  const usable = beds.total - beds.maintenance
  const occupancyRate = usable ? Math.round((beds.occupied / usable) * 100) : 0

  return (
    <>
      <h1 className="text-2xl font-bold">Dashboard</h1>

      {/* 1. Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Available beds" value={beds.available}
          sub={`of ${beds.total - beds.maintenance} usable beds · ${rooms.vacant} rooms with space`}
          to="/admin/rooms?status=vacant" tone="brand" />
        <StatCard label="Pending applications" value={applications.pending} sub="waiting for your review"
          to="/admin/applications?status=submitted" tone="sky" />
        <StatCard label="Waiting for confirmation" value={payments.pending_count}
          sub={payments.pending_count ? `${peso(payments.pending_amount)} reported by tenants` : 'no payments to confirm'}
          to="/admin/payments?status=pending" tone="sky" alert={payments.pending_count > 0} />
        <StatCard label="Unpaid rent" value={peso(payments.unpaid_amount)}
          sub={`${payments.unpaid_count} unpaid record${payments.unpaid_count === 1 ? '' : 's'} (includes overdue)`}
          to="/admin/payments" tone="amber" />
        <StatCard label="Overdue payments" value={payments.overdue_count} sub="past their due date"
          to="/admin/payments?status=overdue" tone={payments.overdue_count ? 'red' : 'neutral'}
          alert={payments.overdue_count > 0} />
        <StatCard label="Active tenants" value={tenants.active} sub={`${occupancyRate}% of usable beds are taken`}
          to="/admin/tenants?status=active" />
        <StatCard label="Collected this month" value={peso(payments.collected_this_month)}
          sub="rent marked as paid" to="/admin/payments?status=paid" tone="brand" />
      </div>

      {/* 2. Charts */}
      {charts ? (
        <Suspense fallback={<p className="text-zinc-500">Loading charts…</p>}>
          <DashboardCharts charts={charts.data} applications={applications} />
        </Suspense>
      ) : chartsError ? (
        <p className="text-red-600">{chartsError}</p>
      ) : (
        <p className="text-zinc-500">Loading charts…</p>
      )}

      {/* 3. Progress bars */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-3 p-5">
          <h2 className="font-semibold">Bed occupancy</h2>
          <div className="flex h-3 overflow-hidden rounded-full bg-zinc-100">
            <div className="bg-brand-700" style={{ width: pct(beds.occupied) }} />
            <div className="bg-zinc-300" style={{ width: pct(beds.available) }} />
            <div className="bg-zinc-500" style={{ width: pct(beds.maintenance) }} />
          </div>
          <ul className="flex flex-wrap gap-4 text-xs text-zinc-600">
            <li><span className="mr-1 inline-block h-2 w-2 rounded-full bg-brand-700" />Taken {beds.occupied}</li>
            <li><span className="mr-1 inline-block h-2 w-2 rounded-full bg-zinc-300" />Free {beds.available}</li>
            <li><span className="mr-1 inline-block h-2 w-2 rounded-full bg-zinc-500" />Maintenance {beds.maintenance}</li>
          </ul>
        </div>

        <div className="card space-y-3 p-5">
          <h2 className="font-semibold">Application pipeline</h2>
          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              ['submitted', applications.pending],
              ['approved', applications.approved],
              ['moved_in', applications.moved_in],
              ['declined', applications.declined],
            ].map(([status, count]) => (
              <div key={status} className="rounded-lg bg-zinc-50 p-3">
                <p className="text-2xl font-bold">{count}</p>
                <div className="mt-1"><StatusBadge status={status} /></div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 4. Tables at the end */}
      <div className="space-y-3">
        <div className="flex items-end justify-between">
          <h2 className="font-semibold">Recent applications</h2>
          <Link to="/admin/applications" className="text-sm font-medium text-brand-700 hover:underline">View all</Link>
        </div>
        <DataTable
          rows={recent}
          empty="No applications yet."
          columns={[
            { header: 'Applicant', cell: (a) => <span className="font-medium">{a.applicant_name}</span> },
            { header: 'Room', cell: (a) => a.room_title },
            { header: 'Submitted', cell: (a) => formatDate(a.created_at) },
            { header: 'Status', cell: (a) => <StatusBadge status={a.status} /> },
          ]}
        />
      </div>

      <div className="space-y-3">
        <div className="flex items-end justify-between">
          <h2 className="font-semibold">Recent activity</h2>
          <Link to="/admin/activity" className="text-sm font-medium text-brand-700 hover:underline">View full log</Link>
        </div>
        <DataTable
          rows={activity}
          empty="No activity yet."
          columns={[
            { header: 'When', cell: (l) => <span className="whitespace-nowrap">{formatDateTime(l.created_at)}</span> },
            { header: 'User', cell: (l) => l.user_name || <span className="text-zinc-400">Not logged in</span> },
            { header: 'Action', cell: (l) => <ActionBadge action={l.action} /> },
            { header: 'What happened', cell: (l) => l.description },
          ]}
        />
      </div>
    </>
  )
}
