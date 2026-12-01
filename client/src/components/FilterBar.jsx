export default function FilterBar({ onSubmit, onReset, children }) {
  return (
    <form onSubmit={onSubmit} className="card flex flex-wrap items-end gap-3 p-4">
      {children}
      <div className="flex gap-2">
        <button className="btn btn-primary">Apply</button>
        <button type="button" onClick={onReset} className="btn btn-outline">Reset</button>
      </div>
    </form>
  )
}
