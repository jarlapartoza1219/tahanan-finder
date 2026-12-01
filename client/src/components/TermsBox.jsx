import { TERMS } from '../content/terms'

export default function TermsBox() {
  return (
    <div
      tabIndex={0}
      aria-label="Terms and Conditions"
      className="h-56 space-y-4 overflow-y-auto rounded-lg border border-zinc-300 bg-zinc-50 p-4 text-sm text-zinc-700"
    >
      {TERMS.map((section) => (
        <div key={section.title}>
          <h4 className="font-semibold text-zinc-900">{section.title}</h4>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {section.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
      ))}
    </div>
  )
}
