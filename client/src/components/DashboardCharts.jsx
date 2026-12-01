import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { monthShort, peso, roomType } from '../utils/format'

// Brand red and neutral grays, the same as the rest of the site
const RED = '#b01b1d'
const RED_LIGHT = '#f96464'
const GRAY = '#71717a'
const GRAY_LIGHT = '#d4d4d8'

const compactPeso = (v) => (v >= 1000 ? `₱${v / 1000}k` : `₱${v}`)

function ChartCard({ title, subtitle, empty, children }) {
  return (
    <div className="card p-5">
      <h2 className="font-semibold">{title}</h2>
      <p className="text-xs text-zinc-500">{subtitle}</p>
      <div className="mt-4 h-64">
        {empty ? (
          <div className="flex h-full items-center justify-center text-sm text-zinc-400">No data yet</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
        )}
      </div>
    </div>
  )
}

// charts = response of /api/dashboard/charts, applications = counts from /api/dashboard/summary
export default function DashboardCharts({ charts, applications }) {
  const rent = charts.rent_by_month.map((m) => ({ name: monthShort(m.month), Paid: m.paid, 'Still owed': m.unpaid }))
  const apps = charts.applications_by_month.map((m) => ({ name: monthShort(m.month), Applications: m.count }))
  const beds = charts.beds_by_type.map((b) => ({
    name: roomType(b.capacity), Taken: b.taken, Free: b.free, Maintenance: b.maintenance,
  }))
  const status = [
    { name: 'Submitted', value: applications.pending, color: GRAY },
    { name: 'Approved', value: applications.approved, color: RED_LIGHT },
    { name: 'Moved in', value: applications.moved_in, color: RED },
    { name: 'Declined', value: applications.declined, color: GRAY_LIGHT },
  ]

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <ChartCard
        title="Rent by month"
        subtitle="How much of each month's rent was paid, and how much is still owed"
        empty={rent.every((m) => m.Paid === 0 && m['Still owed'] === 0)}
      >
        <BarChart data={rent}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tickLine={false} />
          <YAxis tickFormatter={compactPeso} width={50} tickLine={false} axisLine={false} />
          <Tooltip formatter={(v) => peso(v)} />
          <Legend />
          <Bar dataKey="Paid" stackId="rent" fill={RED} />
          <Bar dataKey="Still owed" stackId="rent" fill={GRAY_LIGHT} />
        </BarChart>
      </ChartCard>

      <ChartCard
        title="Applications by status"
        subtitle="Where every application stands right now"
        empty={status.every((s) => s.value === 0)}
      >
        <PieChart>
          <Pie data={status} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
            {status.map((s) => <Cell key={s.name} fill={s.color} />)}
          </Pie>
          <Tooltip />
          <Legend />
        </PieChart>
      </ChartCard>

      <ChartCard
        title="Beds by room type"
        subtitle="Taken, free, and out of service, for each room type"
        empty={beds.length === 0}
      >
        <BarChart data={beds}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tickLine={false} />
          <YAxis allowDecimals={false} width={30} tickLine={false} axisLine={false} />
          <Tooltip />
          <Legend />
          <Bar dataKey="Taken" stackId="beds" fill={RED} />
          <Bar dataKey="Free" stackId="beds" fill={GRAY_LIGHT} />
          <Bar dataKey="Maintenance" stackId="beds" fill={GRAY} />
        </BarChart>
      </ChartCard>

      <ChartCard
        title="New applications per month"
        subtitle="Last 6 months"
        empty={apps.every((m) => m.Applications === 0)}
      >
        <LineChart data={apps}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" tickLine={false} />
          <YAxis allowDecimals={false} width={30} tickLine={false} axisLine={false} />
          <Tooltip />
          <Line type="monotone" dataKey="Applications" stroke={RED} strokeWidth={3} dot={{ r: 4, fill: RED }} />
        </LineChart>
      </ChartCard>
    </div>
  )
}
