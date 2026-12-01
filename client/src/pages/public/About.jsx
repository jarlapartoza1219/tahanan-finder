import { Link } from 'react-router-dom'
import { ClipboardList, DoorOpen, Search, Wallet } from 'lucide-react'
import { useFetch } from '../../hooks/useFetch'
import { SITE } from '../../content/site'
import { peso, roomType } from '../../utils/format'
import aboutHero from '../../assets/about.jpg'

const STEPS = [
  { icon: Search, title: '1. Browse and choose', text: 'Look through the rooms and pick the room type you want: Solo, or shared by 2, 4, 6 or 8 people.' },
  { icon: ClipboardList, title: '2. Apply online', text: 'Fill in one short form and agree to the house rules and deposit terms.' },
  { icon: DoorOpen, title: '3. The owner places you', text: 'The owner reviews your application and, once approved, assigns your bed in a room of the type you chose.' },
  { icon: Wallet, title: '4. Move in and pay', text: 'Pay your monthly rent and keep track of every payment in your account.' },
]

export default function About() {
  const { data: types } = useFetch('/rooms/types')

  return (
    <div className="space-y-12">
      {/* Edge-to-edge low-exposure hero banner using about.jpg */}
      <section className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] -mt-8 flex min-h-[50vh] w-screen items-center justify-center overflow-hidden bg-zinc-950 text-white shadow-lg sm:min-h-[55vh]">
        <img
          src={aboutHero}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-black/55" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent" />

        <div className="relative mx-auto w-full max-w-6xl px-6 py-20 text-center sm:py-24">
          <h1 className="text-3xl font-bold drop-shadow sm:text-5xl">About {SITE.name}</h1>
          <p className="mx-auto mt-3 max-w-2xl text-zinc-100 drop-shadow">{SITE.tagline}</p>
        </div>
      </section>

      <section className="space-y-4 text-lg leading-relaxed text-zinc-700 sm:text-xl">
        <p>
          {SITE.name} is a boarding house for students and working people. We keep one simple idea: a safe,
          clean place to stay should not cost a fortune. That is why our rooms work like bed spaces. The more
          people share a room, the less each person pays.
        </p>
        <p>
          Everything is handled online. You can see which rooms have free beds, apply in a few minutes,
          follow your application, and check your rent payments, all in one place.
        </p>
      </section>

      <section>
        <h2 className="mb-4 text-center text-xl font-bold">How it works</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-zinc-500">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {types && types.data.length > 0 && (
        <section className="mx-auto max-w-3xl">
          <h2 className="mb-1 text-center text-xl font-bold">Room types and prices</h2>
          <p className="mb-4 text-center text-sm text-zinc-500">Prices are per person, per month.</p>
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-zinc-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Room type</th>
                  <th className="px-4 py-3 font-medium">Rooms</th>
                  <th className="px-4 py-3 font-medium">Free beds</th>
                  <th className="px-4 py-3 font-medium">Price from</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {types.data.map((t) => (
                  <tr key={t.capacity}>
                    <td className="px-4 py-3 font-medium">{roomType(t.capacity)}</td>
                    <td className="px-4 py-3">{t.rooms}</td>
                    <td className="px-4 py-3">{t.beds_available}</td>
                    <td className="px-4 py-3 font-semibold text-brand-700">{peso(t.from_price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="rounded-2xl bg-linear-to-r from-zinc-800 to-zinc-900 px-6 py-10 text-center text-white">
        <h2 className="text-xl font-bold">Ready to find your room?</h2>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link to="/rooms" className="btn bg-white text-brand-700 hover:bg-brand-50">Browse rooms</Link>
          <Link to="/contact" className="btn border border-white/40 text-white hover:bg-white/10">Contact us</Link>
        </div>
      </section>
    </div>
  )
}