import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, MapPin, Users } from 'lucide-react'
import api, { fieldErrors, getError } from '../../api/client'
import { useAuth } from '../../context/useAuth'
import { useFetch } from '../../hooks/useFetch'
import TermsBox from '../../components/TermsBox'
import { bedsText, peso, roomTypeLong, todayStr } from '../../utils/format'

// These mirror the server rules (server/src/validators/schemas.js).
// The server still re-checks everything, so these are for guidance only.
const PHONE = /^[0-9+\-\s]{7,20}$/
const RULES = {
  applicant_name: (v) => (v.trim().length >= 2 ? '' : 'Enter your full name (at least 2 characters).'),
  phone: (v) => (PHONE.test(v.trim()) ? '' : 'Use 7 to 20 characters: digits, +, - or spaces.'),
  school_or_workplace: (v) => (v.trim().length >= 2 ? '' : 'Tell us where you study or work.'),
  emergency_contact_name: (v) => (v.trim().length >= 2 ? '' : 'Enter your emergency contact’s name.'),
  emergency_contact_phone: (v) => (PHONE.test(v.trim()) ? '' : 'Use 7 to 20 characters: digits, +, - or spaces.'),
  desired_move_in_date: (v) =>
    !v ? 'Choose your preferred move-in date.' : v < todayStr() ? 'Move-in date cannot be in the past.' : '',
}
const TERMS_ERROR = 'You must agree to the Terms and Conditions to apply.'

export default function ApplyForm() {
  const { roomId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { data, loading, error: roomError } = useFetch(`/rooms/${roomId}`)

  const [form, setForm] = useState(() => ({
    applicant_name: user.full_name || '',
    phone: user.phone || '',
    school_or_workplace: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    desired_move_in_date: '',
    message: '',
    terms_accepted: false,
  }))
  const [touched, setTouched] = useState({})
  const [serverErrors, setServerErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (loading) return <p className="text-zinc-500">Loading room…</p>
  if (roomError) {
    return (
      <div className="space-y-4">
        <p className="text-red-600">{roomError}</p>
        <Link to="/rooms" className="btn btn-outline">Back to rooms</Link>
      </div>
    )
  }
  const room = data.data
  if (room.status !== 'vacant') {
    return (
      <div className="card space-y-4 p-6">
        <p>This room is not available for applications right now.</p>
        <Link to="/rooms?status=vacant" className="btn btn-primary">See vacant rooms</Link>
      </div>
    )
  }

  // Recomputed on every keystroke, so hints update live
  const errors = Object.fromEntries(Object.entries(RULES).map(([k, fn]) => [k, fn(form[k])]))
  const formValid = Object.values(errors).every((e) => !e) && form.terms_accepted

  const onChange = (e) => {
    const { name, type, checked, value } = e.target
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value })
    setServerErrors((s) => ({ ...s, [name]: undefined }))
  }
  const onBlur = (e) => setTouched((t) => ({ ...t, [e.target.name]: true }))

  // Red message only after leaving the field, never while still typing
  const message = (name) => (touched[name] && errors[name]) || serverErrors[name]
  const termsMessage = (touched.terms_accepted && !form.terms_accepted && TERMS_ERROR) || serverErrors.terms_accepted

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    setServerErrors({})
    if (!formValid) {
      setTouched({ ...Object.fromEntries(Object.keys(RULES).map((k) => [k, true])), terms_accepted: true })
      return
    }
    setBusy(true)
    try {
      const payload = { room_id: Number(roomId), ...form }
      if (!payload.message.trim()) delete payload.message
      const res = await api.post('/applications', payload)
      navigate(`/my-applications/${res.data.data.id}`, { state: { submitted: true }, replace: true })
    } catch (err) {
      setServerErrors(fieldErrors(err))
      setError(getError(err))
    } finally {
      setBusy(false)
    }
  }

  // Plain function (not a component) so inputs keep focus while typing
  const field = (name, text, { type = 'text', autoComplete, hint, maxLength, min }) => {
    const msg = message(name)
    const valid = form[name].trim() !== '' && !errors[name]
    return (
      <div>
        <label className="label flex items-center justify-between" htmlFor={name}>
          <span>{text} <span className="text-red-500">*</span></span>
          {valid && <Check className="h-4 w-4 text-emerald-600" />}
        </label>
        <input
          id={name} name={name} type={type} autoComplete={autoComplete} maxLength={maxLength} min={min}
          value={form[name]} onChange={onChange} onBlur={onBlur} aria-invalid={Boolean(msg)}
          className={`input ${msg ? 'border-red-400' : ''}`}
        />
        {msg ? <p className="mt-1 text-xs text-red-600">{msg}</p> : hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Apply for a room</h1>

      <div className="grid gap-6 lg:grid-cols-3">
        <aside className="card space-y-2 self-start p-5 lg:order-2">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">You are applying for</p>
          <h2 className="text-lg font-semibold">{room.title}</h2>
          <p className="flex items-center gap-1 text-sm text-zinc-600"><MapPin className="h-4 w-4" /> {room.location}</p>
          <p className="flex items-center gap-1 text-sm text-zinc-600"><Users className="h-4 w-4" /> {roomTypeLong(room.capacity)} · {bedsText(room)}</p>
          <p className="text-2xl font-bold text-brand-700">{peso(room.price)}<span className="text-xs font-normal text-zinc-500"> per person / month</span></p>
          {room.capacity > 1 && (
            <p className="text-xs text-zinc-500">You are choosing a shared room. The owner assigns your bed when you move in.</p>
          )}
          <Link to={`/rooms/${room.id}`} className="text-sm text-brand-700 hover:underline">View room details</Link>
        </aside>

        <form onSubmit={onSubmit} noValidate className="card space-y-5 p-6 lg:order-1 lg:col-span-2">
          <p className="text-sm text-zinc-500">Fields marked with * are required.</p>

          {error && !Object.values(serverErrors).some(Boolean) && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
          )}

          <h3 className="font-semibold">About you</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {field('applicant_name', 'Full name', { autoComplete: 'name', maxLength: 100, hint: 'As it appears on your ID.' })}
            {field('phone', 'Mobile number', { autoComplete: 'tel', maxLength: 20, hint: 'e.g. 0917 123 4567' })}
          </div>
          {field('school_or_workplace', user.user_type === 'worker' ? 'Workplace' : 'School or workplace', {
            maxLength: 150, hint: 'Name of your school or employer.',
          })}

          <h3 className="pt-2 font-semibold">Emergency contact</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {field('emergency_contact_name', 'Contact name', { maxLength: 100, hint: 'A parent, guardian, or relative.' })}
            {field('emergency_contact_phone', 'Contact number', { maxLength: 20, hint: 'Someone we can reach in an emergency.' })}
          </div>

          <h3 className="pt-2 font-semibold">Move-in</h3>
          {field('desired_move_in_date', 'Preferred move-in date', {
            type: 'date', min: todayStr(), hint: 'Today or a later date.',
          })}
          <div>
            <label className="label" htmlFor="message">Message to the owner (optional)</label>
            <textarea id="message" name="message" rows={3} maxLength={1000} value={form.message}
              onChange={onChange} className="input" placeholder="Anything the owner should know?" />
            <p className="mt-1 text-right text-xs text-zinc-500">{form.message.length}/1000</p>
          </div>

          <h3 className="pt-2 font-semibold">Terms and Conditions</h3>
          <TermsBox />
          <div>
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input type="checkbox" name="terms_accepted" checked={form.terms_accepted}
                onChange={onChange} onBlur={onBlur} className="mt-0.5 h-4 w-4 accent-brand-600" />
              <span>I have read and agree to the house rules and deposit terms above. <span className="text-red-500">*</span></span>
            </label>
            {termsMessage && <p className="mt-1 text-xs text-red-600">{termsMessage}</p>}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Link to={`/rooms/${room.id}`} className="btn btn-outline">Cancel</Link>
            <button className="btn btn-primary" disabled={busy}>
              {busy ? 'Submitting…' : 'Submit application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
