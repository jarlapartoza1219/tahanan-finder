import { Link } from 'react-router-dom'
import StatusBadge from '../../components/StatusBadge'
import { useFetch } from '../../hooks/useFetch'
import { formatDate, peso } from '../../utils/format'

export default function MyPayments() {
  const { data, loading, error } = useFetch('/payments/mine')

  if (loading) return <p className="text-zinc-500">Loading…</p>
  if (error) return <p className="text-red-600">{error}</p>

  const payments = data.data
  const open = payments.filter((p) => p.status !== 'paid')
  const totalDue = open.reduce((sum, p) => sum + Number(p.amount), 0)
  const overdue = open.filter((p) => p.status === 'overdue').length
  const nextDue = open.map((p) => p.due_date).sort()[0]

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My payments</h1>

      {payments.length === 0 ? (
        <div className="card space-y-3 p-8 text-center">
          <p className="text-zinc-500">No payment records yet. Your rent will appear here once you have moved in.</p>
          <Link to="/my-applications" className="btn btn-outline">View my applications</Link>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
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
          </div>

          <div className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-zinc-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Due date</th>
                  <th className="px-4 py-3 font-medium">Room</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Paid on</th>
                  <th className="px-4 py-3 font-medium">Method</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">{formatDate(p.due_date)}</td>
                    <td className="px-4 py-3">{p.room_title}</td>
                    <td className="px-4 py-3 font-medium">{peso(p.amount)}</td>
                    <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                    <td className="px-4 py-3">{formatDate(p.paid_date)}</td>
                    <td className="px-4 py-3">{p.method || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-zinc-500">Payments are recorded by the owner. Contact them if something looks wrong.</p>
        </>
      )}
    </div>
  )
}
