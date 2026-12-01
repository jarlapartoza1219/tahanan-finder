import Modal from './Modal'
import { useAsync } from '../hooks/useAsync'

// Ask first, then run onConfirm. Server errors (e.g. "tenant exists") show inside the dialog.
export default function ConfirmModal({
  title, children, confirmText = 'Confirm', danger = false, onConfirm, onClose, onDone,
}) {
  const { busy, error, run } = useAsync()

  async function confirm() {
    if (await run(onConfirm)) onDone()
  }

  return (
    <Modal title={title} onClose={onClose}>
      <div className="space-y-4 text-sm text-zinc-600">
        <div>{children}</div>
        {error && <p className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={confirm} disabled={busy}>
            {busy ? 'Working…' : confirmText}
          </button>
        </div>
      </div>
    </Modal>
  )
}
