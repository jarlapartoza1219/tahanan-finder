// Label + input + hint/error. The input is passed as children.
export default function Field({ label, error, hint, required = false, className = '', children }) {
  return (
    <div className={className}>
      <label className="block">
        <span className="label">
          {label} {required && <span className="text-red-500">*</span>}
        </span>
        {children}
      </label>
      {error ? (
        <p className="mt-1 text-xs text-red-600">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>
      )}
    </div>
  )
}
