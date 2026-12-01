import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Check, Circle, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../../context/useAuth'
import { fieldErrors, getError } from '../../api/client'

// These mirror the server's rules (server/src/validators/auth.js).
// The server still re-checks everything, so this is for guidance only.
const RULES = {
  full_name: (v) =>
    v.trim().length >= 2 ? '' : 'Enter your full name (at least 2 characters).',
  email: (v) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter a valid email, like name@example.com.',
  phone: (v) =>
    !v.trim() || /^[0-9+\-\s]{7,20}$/.test(v.trim())
      ? ''
      : 'Use 7 to 20 characters: digits, +, - or spaces.',
}

const PASSWORD_RULES = [
  { id: 'len', text: 'At least 8 characters', test: (v) => v.length >= 8 },
  { id: 'letter', text: 'Contains a letter (A-Z)', test: (v) => /[A-Za-z]/.test(v) },
  { id: 'number', text: 'Contains a number (0-9)', test: (v) => /[0-9]/.test(v) },
]

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [form, setForm] = useState({
    full_name: '', email: '', phone: '', user_type: 'student', password: '',
  })
  const [touched, setTouched] = useState({})
  const [serverErrors, setServerErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  // Recomputed on every keystroke, so the hints update live
  const errors = {
    full_name: RULES.full_name(form.full_name),
    email: RULES.email(form.email),
    phone: RULES.phone(form.phone),
  }
  const passwordChecks = PASSWORD_RULES.map((r) => ({ ...r, ok: r.test(form.password) }))
  const passwordOk = passwordChecks.every((c) => c.ok)
  const formValid = !errors.full_name && !errors.email && !errors.phone && passwordOk

  const onChange = (e) => {
    const { name, value } = e.target
    setForm({ ...form, [name]: value })
    setServerErrors((s) => ({ ...s, [name]: undefined }))
  }
  const onBlur = (e) => setTouched((t) => ({ ...t, [e.target.name]: true }))

  // Red message only after the person has left the field (not while still typing)
  const message = (name) => (touched[name] && errors[name]) || serverErrors[name]

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    setServerErrors({})
    if (!formValid) {
      setTouched({ full_name: true, email: true, phone: true, password: true })
      return
    }
    setBusy(true)
    try {
      const payload = { ...form }
      if (!payload.phone.trim()) delete payload.phone // phone is optional
      await register(payload)
      navigate(location.state?.from || '/', { replace: true })
    } catch (err) {
      setServerErrors(fieldErrors(err))
      setError(getError(err))
    } finally {
      setBusy(false)
    }
  }

  // Plain function (not a component) so inputs keep focus while typing
  const field = (name, text, { type = 'text', autoComplete, hint, maxLength, required = true }) => {
    const msg = message(name)
    const valid = form[name].trim() !== '' && !errors[name]
    return (
      <div>
        <label className="label flex items-center justify-between" htmlFor={name}>
          <span>
            {text} {required && <span className="text-red-500">*</span>}
          </span>
          {valid && <Check className="h-4 w-4 text-emerald-600" />}
        </label>
        <input
          id={name} name={name} type={type} autoComplete={autoComplete} maxLength={maxLength}
          value={form[name]} onChange={onChange} onBlur={onBlur}
          aria-invalid={Boolean(msg)}
          className={`input ${msg ? 'border-red-400' : ''}`}
        />
        {msg ? (
          <p className="mt-1 text-xs text-red-600">{msg}</p>
        ) : (
          hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>
        )}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-md">
      <form onSubmit={onSubmit} className="card space-y-4 p-6" noValidate>
        <div>
          <h1 className="text-2xl font-bold">Create your account</h1>
          <p className="mt-1 text-sm text-zinc-500">Fields marked with * are required.</p>
        </div>

        {error && !Object.values(serverErrors).some(Boolean) && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
        )}

        {field('full_name', 'Full name', {
          autoComplete: 'name', maxLength: 100, hint: 'Your real name, as it appears on your ID.',
        })}
        {field('email', 'Email', {
          type: 'email', autoComplete: 'email', maxLength: 150,
          hint: 'You will use this to log in.',
        })}
        {field('phone', 'Phone', {
          autoComplete: 'tel', maxLength: 20, required: false,
          hint: 'Optional. 7 to 20 characters: digits, +, - or spaces (e.g. 0917 123 4567).',
        })}

        <div>
          <span className="label">I am a <span className="text-red-500">*</span></span>
          <div className="flex gap-3">
            {['student', 'worker'].map((t) => (
              <label
                key={t}
                className={`flex-1 cursor-pointer rounded-lg border px-3 py-2 text-center text-sm capitalize ${
                  form.user_type === t ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-zinc-300'
                }`}
              >
                <input
                  type="radio" name="user_type" value={t} checked={form.user_type === t}
                  onChange={onChange} className="sr-only"
                />
                {t}
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="label" htmlFor="password">
            Password <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <input
              id="password" name="password" autoComplete="new-password" maxLength={72}
              type={showPassword ? 'text' : 'password'}
              value={form.password} onChange={onChange} onBlur={onBlur}
              aria-invalid={Boolean(touched.password && !passwordOk)}
              className={`input pr-10 ${touched.password && !passwordOk ? 'border-red-400' : ''}`}
            />
            <button
              type="button" onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-zinc-400 hover:text-zinc-600"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {/* Live checklist: each line turns green as the password meets it */}
          <ul className="mt-2 space-y-1" aria-live="polite">
            {passwordChecks.map((c) => (
              <li
                key={c.id}
                className={`flex items-center gap-2 text-xs ${
                  c.ok ? 'text-emerald-700' : touched.password ? 'text-red-600' : 'text-zinc-500'
                }`}
              >
                {c.ok ? <Check className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
                {c.text}
              </li>
            ))}
          </ul>
          {serverErrors.password && <p className="mt-1 text-xs text-red-600">{serverErrors.password}</p>}
        </div>

        <button className="btn btn-primary w-full" disabled={busy}>
          {busy ? 'Creating account…' : 'Sign up'}
        </button>
        <p className="text-center text-sm text-zinc-500">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-700 hover:underline">Log in</Link>
        </p>
      </form>
    </div>
  )
}
