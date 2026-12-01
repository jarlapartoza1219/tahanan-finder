import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Clock, Mail, MapPin, Phone, Send } from 'lucide-react'
import { SITE } from '../../content/site'
import heroImage from '../../assets/bldg.jpg'

const FAQ = [
  {
    q: 'How do I apply for a room?',
    a: 'Create an account, open the room you like, and press “Apply for this room”. You will fill in a short form and agree to the Terms and Conditions.',
  },
  {
    q: 'Can I choose my own bed?',
    a: 'You choose the room type (Solo, or shared by 2, 4, 6 or 8 people). When your application is approved, the owner assigns your bed in a room of that type.',
  },
  {
    q: 'Why are bigger rooms cheaper?',
    a: 'The price is per person. The more people who share a room, the lower the price each person pays.',
  },
  {
    q: 'How do I pay my rent?',
    a: 'Rent is paid to the owner and recorded in the system. You can see every payment, and what is due, on the My payments page.',
  },
]

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [submitted, setSubmitted] = useState(false)

  const cards = [
    { icon: MapPin, title: 'Visit us', text: SITE.address },
    { icon: Phone, title: 'Call us', text: SITE.phone, href: `tel:${SITE.phone.replace(/\s/g, '')}` },
    { icon: Mail, title: 'Email us', text: SITE.email, href: `mailto:${SITE.email}` },
    { icon: Clock, title: 'Office hours', text: SITE.hours },
  ]

  function handleChange(e) {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  function handleSubmit(e) {
    e.preventDefault()
    setSubmitted(true)
  }

  return (
    <div className="space-y-16">
      {/* Edge-to-Edge Low-Exposure Hero using bldg.jpg */}
      <section className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] flex min-h-[60vh] w-screen items-center justify-center overflow-hidden bg-[#141312] text-white shadow-lg sm:min-h-[65vh]">
        <img
          src={heroImage}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-[50%_55%]"
        />
        <div className="absolute inset-0 bg-black/55" />
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/60 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/65 to-transparent" />

        <div className="relative mx-auto w-full max-w-4xl px-6 py-20 text-center sm:py-24">
          <p className="text-xs font-semibold tracking-widest text-brand-300 uppercase">We&apos;re Here to Help</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight drop-shadow-sm sm:text-5xl">Contact us</h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-zinc-100/95 drop-shadow-xs sm:text-lg">
            Questions about a room, your application, or scheduling a visit? Reach out to our team anytime.
          </p>
        </div>
      </section>

      {/* Contact Info Cards + Get in Touch Form */}
      <section className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Direct Contact Details */}
        <div className="space-y-4 lg:col-span-5">
          <div>
            <p className="text-xs font-semibold tracking-widest text-brand-700 uppercase">Direct Channels</p>
            <h2 className="mt-1 text-2xl font-bold text-[#141312]">Reach out directly</h2>
            <p className="mt-1 text-sm text-zinc-600">
              Drop by during office hours or reach us via phone or email.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            {cards.map(({ icon: Icon, title, text, href }) => (
              <div key={title} className="card flex items-start gap-4 p-5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-[#141312]">{title}</h3>
                  {href ? (
                    <a href={href} className="mt-0.5 block text-sm font-medium text-brand-700 hover:underline">
                      {text}
                    </a>
                  ) : (
                    <p className="mt-0.5 text-sm text-zinc-600">{text}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Get in Touch Form */}
        <div className="card p-6 sm:p-8 lg:col-span-7">
          <p className="text-xs font-semibold tracking-widest text-brand-700 uppercase">Send a Message</p>
          <h2 className="mt-1 text-2xl font-bold text-[#141312]">Get in touch</h2>
          <p className="mt-1 text-sm text-zinc-600">
            Fill out the form below and we will get back to you as soon as possible.
          </p>

          {submitted ? (
            <div className="mt-6 rounded-xl border border-brand-200 bg-brand-50 p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-brand-700" />
              <h3 className="mt-3 text-lg font-semibold text-[#141312]">Message sent!</h3>
              <p className="mt-1 text-sm text-zinc-600">
                Thank you, <span className="font-medium text-[#141312]">{form.name}</span>. We received your inquiry and will reply to{' '}
                <span className="font-medium text-[#141312]">{form.email}</span> shortly.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false)
                  setForm({ name: '', email: '', subject: '', message: '' })
                }}
                className="btn btn-outline mt-5"
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className="label">Full name</label>
                  <input
                    id="contact-name"
                    name="name"
                    type="text"
                    required
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Juan Dela Cruz"
                    className="input"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="label">Email address</label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    required
                    value={form.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                    className="input"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-subject" className="label">Subject</label>
                <input
                  id="contact-subject"
                  name="subject"
                  type="text"
                  required
                  value={form.subject}
                  onChange={handleChange}
                  placeholder="Room availability, ocular visit, or general inquiry"
                  className="input"
                />
              </div>

              <div>
                <label htmlFor="contact-message" className="label">Message</label>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={5}
                  required
                  value={form.message}
                  onChange={handleChange}
                  placeholder="Write your questions or preferred schedule for a visit..."
                  className="input resize-y"
                />
              </div>

              <div className="pt-1">
                <button type="submit" className="btn btn-primary w-full py-2.5 sm:w-auto sm:px-6">
                  <Send className="h-4 w-4" />
                  <span>Send message</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Full-Width FAQ Section */}
      <section className="space-y-4">
        <div>
          <p className="text-xs font-semibold tracking-widest text-brand-700 uppercase">Help Center</p>
          <h2 className="mt-1 text-2xl font-bold text-[#141312]">Frequently asked questions</h2>
        </div>

        <div className="space-y-3">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="card group p-5">
              <summary className="cursor-pointer font-semibold text-[#141312] marker:text-brand-600">
                {q}
              </summary>
              <p className="mt-2.5 text-base leading-relaxed text-zinc-600">{a}</p>
            </details>
          ))}
        </div>

        <div className="pt-4 text-center">
          <Link to="/rooms" className="btn btn-primary px-6 py-2.5">
            Browse rooms
          </Link>
        </div>
      </section>
    </div>
  )
}