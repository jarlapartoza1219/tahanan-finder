import { useState } from 'react'
import { Download } from 'lucide-react'
import ActionBadge from '../../components/ActionBadge'
import DataTable from '../../components/DataTable'
import Field from '../../components/Field'
import FilterBar from '../../components/FilterBar'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import StatusBadge from '../../components/StatusBadge'
import { useFetch } from '../../hooks/useFetch'
import { useListQuery } from '../../hooks/useListQuery'
import { downloadFile } from '../../utils/download'
import { formatDateTime, label, todayStr } from '../../utils/format'
import { LOG_ACTIONS, LOG_ENTITIES } from '../../utils/logOptions'

export default function ActivityLog() {
  const list = useListQuery({ q: '', entity: '', action: '', from: '', to: '' }, 15)
  const { data, loading, error } = useFetch(`/logs?${list.qs}`)
  const [busy, setBusy] = useState(false)
  const [downloadError, setDownloadError] = useState('')

  const badRange = list.draft.from && list.draft.to && list.draft.from > list.draft.to

  // The CSV report supports the action and date filters
  async function download() {
    setBusy(true)
    setDownloadError('')
    const qs = new URLSearchParams()
    if (list.draft.action) qs.set('status', list.draft.action)
    if (list.draft.from) qs.set('from', list.draft.from)
    if (list.draft.to) qs.set('to', list.draft.to)
    try {
      await downloadFile(`/reports/activity?${qs}`, `activity-log-${todayStr()}.csv`)
    } catch {
      setDownloadError('The download failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const columns = [
    { header: 'When', cell: (l) => <span className="whitespace-nowrap">{formatDateTime(l.created_at)}</span> },
    {
      header: 'User',
      cell: (l) => l.user_name
        ? <><p className="font-medium">{l.user_name}</p><div className="mt-0.5"><StatusBadge status={l.user_role} /></div></>
        : <span className="text-zinc-400">Not logged in</span>,
    },
    { header: 'Action', cell: (l) => <ActionBadge action={l.action} /> },
    { header: 'Record', cell: (l) => <span className="whitespace-nowrap text-zinc-600">{label(l.entity)}{l.entity_id ? ` #${l.entity_id}` : ''}</span> },
    { header: 'What happened', cell: (l) => l.description },
    { header: 'IP address', cell: (l) => <span className="text-xs text-zinc-500">{l.ip_address || '—'}</span> },
  ]

  return (
    <>
      <PageHeader title="Activity log">
        <button className="btn btn-outline" onClick={download} disabled={busy || badRange}>
          <Download className="h-4 w-4" /> {busy ? 'Preparing…' : 'Download CSV'}
        </button>
      </PageHeader>
      <p className="-mt-3 text-sm text-zinc-500">
        A record of who did what, and when. It cannot be edited or deleted from this system.
      </p>

      <FilterBar onSubmit={list.submit} onReset={list.reset}>
        <Field label="Search" className="min-w-48 flex-1">
          <input name="q" value={list.draft.q} onChange={list.onDraft} placeholder="Name or description" className="input" />
        </Field>
        <Field label="Record type">
          <select name="entity" value={list.draft.entity} onChange={list.onInstant} className="input">
            <option value="">All</option>
            {LOG_ENTITIES.map((e) => <option key={e} value={e}>{label(e)}</option>)}
          </select>
        </Field>
        <Field label="Action">
          <select name="action" value={list.draft.action} onChange={list.onInstant} className="input">
            <option value="">All</option>
            {LOG_ACTIONS.map((a) => <option key={a} value={a}>{label(a)}</option>)}
          </select>
        </Field>
        <Field label="From">
          <input name="from" type="date" value={list.draft.from} onChange={list.onInstant} className="input" />
        </Field>
        <Field label="To" error={badRange ? '“From” must be before “to”.' : ''}>
          <input name="to" type="date" value={list.draft.to} onChange={list.onInstant} className="input" />
        </Field>
      </FilterBar>

      {downloadError && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{downloadError}</p>}
      {loading && <p className="text-zinc-500">Loading…</p>}
      {error && <p className="text-red-600">{error}</p>}
      {data && (
        <>
          <DataTable columns={columns} rows={data.data} empty="No activity matches these filters." />
          <Pagination pagination={data.pagination} onPage={list.setPage} />
        </>
      )}
    </>
  )
}
