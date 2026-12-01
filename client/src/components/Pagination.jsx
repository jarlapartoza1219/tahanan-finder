export default function Pagination({ pagination, onPage }) {
  if (!pagination) return null
  const { page, pages, total } = pagination
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-zinc-500">
      <span>{total} record{total === 1 ? '' : 's'}</span>
      {pages > 1 && (
        <div className="flex items-center gap-3">
          <button className="btn btn-outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
          <span>Page {page} of {pages}</span>
          <button className="btn btn-outline" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
        </div>
      )}
    </div>
  )
}
