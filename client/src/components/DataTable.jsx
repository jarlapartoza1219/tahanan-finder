// columns: [{ header: 'Name', cell: (row) => row.name, className?: 'text-right' }]
export default function DataTable({ columns, rows, empty = 'Nothing to show.' }) {
  if (!rows.length) return <p className="card p-8 text-center text-zinc-500">{empty}</p>

  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-zinc-200 text-zinc-500">
          <tr>
            {columns.map((c) => (
              <th key={c.header} className={`whitespace-nowrap px-4 py-3 font-medium ${c.className || ''}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {rows.map((row, i) => (
            <tr key={row.id ?? i}>
              {columns.map((c) => (
                <td key={c.header} className={`px-4 py-3 ${c.className || ''}`}>{c.cell(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
