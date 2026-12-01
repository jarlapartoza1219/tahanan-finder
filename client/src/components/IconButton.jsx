export default function IconButton({ icon: Icon, label, onClick, danger = false }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`rounded-lg p-2 transition ${
        danger ? 'text-zinc-400 hover:bg-red-50 hover:text-red-600' : 'text-zinc-400 hover:bg-zinc-100 hover:text-brand-700'
      }`}
    >
      <Icon className="h-4 w-4" />
    </button>
  )
}
