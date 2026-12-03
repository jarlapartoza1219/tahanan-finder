import { useState } from 'react'
import { Download } from 'lucide-react'
import ActionBadge from '../../components/ActionBadge'
import DataTable from '../../components/DataTable'
import Field from '../../components/Field'
import PageHeader from '../../components/PageHeader'
import StatusBadge from '../../components/StatusBadge'
import { useFetch } from '../../hooks/useFetch'
import { downloadFile } from '../../utils/download'
import { formatDate, formatDateTime, formatMonth, label, peso, statusLabel, todayStr } from '../../utils/format'

// Two kinds of report. "list" reports join several tables. "summary" reports add things up
// with GROUP BY / SUM / COUNT / HAVING. Keys match the column names the server returns.
const REPORTS = {
  rooms: {
    group: 'list', title: 'Rooms', statuses: ['vacant', 'occupied', 'maintenance'], dateLabel: 'Date added',
    cols: ['id', 'title', 'location', 'price', 'capacity', 'occupants', 'status', 'created_at'],
  },
  applications: {
    group: 'list', title: 'Applications', statuses: ['submitted', 'approved', 'moved_in', 'declined'], dateLabel: 'Date submitted',
    cols: ['id', 'applicant_name', 'email', 'room', 'school_or_workplace', 'desired_move_in_date', 'status', 'created_at'],
  },
  tenants: {
    group: 'list', title: 'Tenants', statuses: ['active', 'moved_out'], dateLabel: 'Move-in date',
    cols: ['id', 'tenant', 'email', 'room', 'move_in_date', 'move_out_date', 'deposit_amount', 'monthly_rent', 'status'],
  },
  payments: {
    group: 'list', title: 'Payments', statuses: ['paid', 'unpaid', 'overdue', 'pending'], dateLabel: 'Due date',
    cols: ['id', 'tenant', 'room', 'amount', 'due_date', 'paid_date', 'status', 'method', 'reference_no'],
  },
  activity: {
    group: 'list', title: 'Activity log', statuses: [], filterLabel: 'Action', dateLabel: 'Date',
    cols: ['created_at', 'user_name', 'user_role', 'action', 'entity', 'description'],
  },

  revenue: {
    group: 'summary', title: 'Revenue by month', dateLabel: 'Due date',
    note: 'Rent grouped by the month it was due: how much was collected, what is still owed, and the collection rate.',
    cols: ['month', 'records', 'paid_records', 'collected', 'unpaid', 'overdue', 'awaiting', 'collection_rate'],
  },
  occupancy: {
    group: 'summary', title: 'Occupancy by room type',
    note: 'Beds taken and free for each room type (Solo, 2, 4, 6, 8), with the occupancy rate and average price per person.',
    cols: ['room_type', 'rooms', 'total_beds', 'beds_taken', 'maintenance_beds', 'beds_free', 'occupancy_rate', 'avg_price_per_person'],
  },
  room_income: {
    group: 'summary', title: 'Income per room',
    note: 'For every room: how many people live there, the monthly rent it brings in, what has been collected, and what is outstanding.',
    cols: ['room', 'location', 'room_type', 'price', 'occupants', 'monthly_income', 'collected', 'outstanding'],
  },
  balances: {
    group: 'summary', title: 'Tenants with unpaid balances', dateLabel: 'Due date',
    note: 'Only tenants who owe money (SQL HAVING), with the total they owe and how many days late the oldest payment is.',
    cols: ['tenant', 'email', 'room', 'unpaid_records', 'balance', 'oldest_due_date', 'days_overdue'],
  },
  applications_summary: {
    group: 'summary', title: 'Applications by month', dateLabel: 'Date submitted',
    note: 'Applications grouped by the month they were submitted, split by status, with the move-in rate.',
    cols: ['month', 'applications', 'pending', 'approved', 'moved_in', 'declined', 'move_in_rate'],
  },
}

const HEADERS = {
  id: 'ID', applicant_name: 'Applicant', school_or_workplace: 'School / workplace',
  desired_move_in_date: 'Desired move-in', created_at: 'Created', deposit_amount: 'Deposit',
  monthly_rent: 'Monthly rent', price: 'Price per person', capacity: 'Room type (people)',
  occupants: 'Occupants', user_name: 'User', user_role: 'Role', entity: 'Record type',
  paid_records: 'Paid records', collection_rate: 'Collection rate', total_beds: 'Total beds',
  beds_taken: 'Beds taken', maintenance_beds: 'Maintenance beds', beds_free: 'Beds free',
  occupancy_rate: 'Occupancy rate', avg_price_per_person: 'Avg price per person',
  monthly_income: 'Monthly income', unpaid_records: 'Unpaid records', oldest_due_date: 'Oldest due date',
  days_overdue: 'Days overdue', move_in_rate: 'Move-in rate', pending: 'Pending', moved_in: 'Moved in',
  records: 'Rent records', room_type: 'Room type', reference_no: 'Reference no.',
  awaiting: 'Awaiting confirmation',
}
const MONEY = new Set(['price', 'amount', 'deposit_amount', 'monthly_rent', 'collected', 'unpaid', 'overdue', 'awaiting',
  'balance', 'monthly_income', 'outstanding', 'avg_price_per_person'])
const PERCENT = new Set(['collection_rate', 'occupancy_rate', 'move_in_rate'])
const DATES = new Set(['desired_move_in_date', 'move_in_date', 'move_out_date', 'due_date', 'paid_date', 'oldest_due_date'])
const PREVIEW_ROWS = 100

function renderCell(key, row, type) {
  const v = row[key]
  if (key === 'status') return <StatusBadge status={v} />
  if (key === 'user_role') return v ? <StatusBadge status={v} /> : '—'
  if (key === 'action') return <ActionBadge action={v} />
  if (v === null || v === undefined || v === '') return '—'
  if (key === 'month') return formatMonth(v)
  if (key === 'created_at') return type === 'activity' ? formatDateTime(v) : formatDate(v)
  if (MONEY.has(key)) return peso(v)
  if (PERCENT.has(key)) return `${v}%`
  if (DATES.has(key)) return formatDate(v)
  return v
}

export default function Reports() {
  const [type, setType] = useState('rooms')
  const [filters, setFilters] = useState({ status: '', from: '', to: '' })
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState('')

  const report = REPORTS[type]
  const statuses = type === 'activity' ? null : report.statuses
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString()
  const { data, loading, error } = useFetch(`/reports/${type}?${qs}${qs ? '&' : ''}format=json`)

  const onFilter = (e) => setFilters({ ...filters, [e.target.name]: e.target.value })
  const pickType = (t) => { setType(t); setFilters({ status: '', from: '', to: '' }) }
  const badRange = filters.from && filters.to && filters.from > filters.to

  async function download() {
    setDownloading(true)
    setDownloadError('')
    try {
      await downloadFile(`/reports/${type}${qs ? `?${qs}` : ''}`, `${type}-report-${todayStr()}.csv`)
    } catch {
      setDownloadError('The download failed. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  const rows = data?.data || []
  const columns = report.cols.map((key) => ({
    header: HEADERS[key] || label(key),
    cell: (row) => renderCell(key, row, type),
    className: MONEY.has(key) || key === 'created_at' ? 'whitespace-nowrap' : '',
  }))

  const tab = (key) => (
    <button key={key} onClick={() => pickType(key)}
      className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
        type === key ? 'bg-brand-600 text-white shadow-sm' : 'bg-white text-zinc-600 ring-1 ring-zinc-200 hover:bg-zinc-50'
      }`}>
      {REPORTS[key].title}
    </button>
  )
  const keysOf = (group) => Object.keys(REPORTS).filter((k) => REPORTS[k].group === group)

  return (
    <>
      <PageHeader title="Reports">
        <button className="btn btn-primary" onClick={download} disabled={downloading || badRange}>
          <Download className="h-4 w-4" /> {downloading ? 'Preparing…' : 'Download CSV'}
        </button>
      </PageHeader>

      <div className="space-y-3">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Summaries</p>
          <div className="flex flex-wrap gap-2">{keysOf('summary').map(tab)}</div>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Lists</p>
          <div className="flex flex-wrap gap-2">{keysOf('list').map(tab)}</div>
        </div>
      </div>

      {report.note && <p className="rounded-lg bg-white p-3 text-sm text-zinc-600 ring-1 ring-zinc-200">{report.note}</p>}

      {(type === 'activity' || statuses?.length > 0 || report.dateLabel) && (
        <div className="card flex flex-wrap items-end gap-3 p-4">
          {(type === 'activity' || statuses?.length > 0) && (
            <Field label={report.filterLabel || 'Status'}>
              <select name="status" value={filters.status} onChange={onFilter} className="input">
                <option value="">All</option>
                {(type === 'activity'
                  ? ['login', 'login_failed', 'logout', 'register', 'create', 'update', 'delete', 'submit', 'approve', 'decline', 'move_in', 'move_out', 'mark_paid', 'generate', 'export']
                  : statuses
                ).map((s) => <option key={s} value={s}>{type === 'activity' ? label(s) : statusLabel(s)}</option>)}
              </select>
            </Field>
          )}
          {report.dateLabel && (
            <>
              <Field label={`${report.dateLabel}: from`}>
                <input name="from" type="date" value={filters.from} onChange={onFilter} className="input" />
              </Field>
              <Field label="to" error={badRange ? '“From” must be before “to”.' : ''}>
                <input name="to" type="date" value={filters.to} onChange={onFilter} className="input" />
              </Field>
            </>
          )}
          <button className="btn btn-outline" onClick={() => setFilters({ status: '', from: '', to: '' })}>Clear filters</button>
        </div>
      )}

      {downloadError && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{downloadError}</p>}
      {loading && <p className="text-zinc-500">Loading preview…</p>}
      {error && <p className="text-red-600">{error}</p>}
      {data && (
        <>
          <p className="text-sm text-zinc-500">
            {rows.length} row{rows.length === 1 ? '' : 's'}.
            {rows.length > PREVIEW_ROWS && ` Showing the first ${PREVIEW_ROWS} here; the CSV has all of them.`}
          </p>
          <DataTable columns={columns} rows={rows.slice(0, PREVIEW_ROWS)} empty="No data matches these filters." />
        </>
      )}
    </>
  )
}
