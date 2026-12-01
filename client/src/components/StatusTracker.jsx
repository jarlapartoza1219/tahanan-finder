import { Check, X } from 'lucide-react'
import { label } from '../utils/format'

const FLOW = ['submitted', 'approved', 'moved_in']

const STYLE = {
  done: 'border-brand-600 bg-brand-600 text-white',
  current: 'border-brand-600 bg-white text-brand-700',
  todo: 'border-zinc-300 bg-white text-zinc-400',
  bad: 'border-red-500 bg-red-500 text-white',
}

// Shows where an application is: Submitted -> Approved -> Moved in (or Declined)
export default function StatusTracker({ status }) {
  const index = FLOW.indexOf(status)
  const steps =
    status === 'declined'
      ? [{ key: 'submitted', state: 'done' }, { key: 'declined', state: 'bad' }]
      : FLOW.map((key, i) => ({
          key,
          state: i < index ? 'done' : i === index ? (status === 'moved_in' ? 'done' : 'current') : 'todo',
        }))

  return (
    <ol className="flex items-center" aria-label="Application progress">
      {steps.map((step, i) => (
        <li key={step.key} className="flex flex-1 items-center last:flex-none">
          <div className="flex flex-col items-center gap-1">
            <span className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold ${STYLE[step.state]}`}>
              {step.state === 'done' ? <Check className="h-4 w-4" /> : step.state === 'bad' ? <X className="h-4 w-4" /> : i + 1}
            </span>
            <span className="text-xs text-zinc-600">{label(step.key)}</span>
          </div>
          {i < steps.length - 1 && (
            <span className={`mx-2 mb-5 h-0.5 flex-1 ${step.state === 'done' ? 'bg-brand-500' : 'bg-zinc-200'}`} />
          )}
        </li>
      ))}
    </ol>
  )
}
