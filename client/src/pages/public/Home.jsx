import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, MapPin, Search } from 'lucide-react'
import RoomCard from '../../components/RoomCard'
import { useFetch } from '../../hooks/useFetch'
import heroImage from '../../assets/bldg.jpg'
import muzonImage from '../../assets/muzon.jpg'
import franciscoImage from '../../assets/fh.jpg'

const FEATURED_LOCATIONS = [
  {
    name: 'Muzon',
    query: 'Muzon',
    image: muzonImage,
    position: 'object-[50%_28%]',
  },
  {
    name: 'Francisco Homes',
    query: 'Francisco',
    image: franciscoImage,
    position: 'object-[50%_45%]',
  },
  {
    name: 'Sapang Palay',
    query: 'Sapang Palay',
    image: heroImage,
    position: 'object-[50%_55%]',
  },
]

function getLocationPhoto(loc) {
  const lower = loc.toLowerCase()
  if (lower.includes('muzon')) {
    return { src: muzonImage, position: 'object-[50%_28%]' }
  }
  if (lower.includes('francisco')) {
    return { src: franciscoImage, position: 'object-[50%_45%]' }
  }
  if (lower.includes('sapang palay')) {
    return { src: heroImage, position: 'object-[50%_55%]' }
  }
  return null
}

export default function Home() {
  const [q, setQ] = useState('')
  const navigate = useNavigate()
  const { data, loading, error } = useFetch('/rooms?status=vacant&limit=3')
  const { data: locationsData } = useFetch('/rooms/locations')
  const apiLocations = locationsData?.data || []

  const locationCards =
    apiLocations.length > 0
      ? apiLocations.slice(0, 4).map((loc) => {
          const matched = getLocationPhoto(loc)
          return {
            name: loc,
            query: loc,
            image: matched?.src || null,
            position: matched?.position || 'object-center',
          }
        })
      : FEATURED_LOCATIONS

  function search(e) {
    e.preventDefault()
    const query = q.trim()
    navigate(query ? `/rooms?q=${encodeURIComponent(query)}` : '/rooms')
  }

  return (
    <div className="space-y-16">
      {/* Full-Screen Edge-to-Edge Hero (100vh x 100vw) */}
      <section className="relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] flex h-screen min-h-[600px] w-screen flex-col items-center justify-center overflow-hidden bg-[#141312] text-white">
        <img
          src={heroImage}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-[50%_55%]"
        />
        <div className="absolute inset-0 bg-black/50" />
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/60 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/65 to-transparent" />

        <div className="relative mx-auto w-full max-w-4xl px-6 text-center">
          <h1 className="text-4xl font-bold tracking-tight drop-shadow-sm sm:text-6xl">
            Find your next home away from home
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-zinc-100/95 drop-shadow-xs sm:text-lg">
            Browse available boarding house rooms for students and workers, meticulously suited to your budget and daily commute.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/rooms"
              className="inline-flex items-center gap-2 border border-white/80 bg-black/20 px-8 py-3 text-sm font-medium tracking-wide text-white backdrop-blur-xs transition hover:bg-white hover:text-[#141312]"
            >
              <span>Browse Rooms</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Overlapping Search Bar bridging the Full-Screen Photo and Dirty White Body */}
      <section className="relative z-10 mx-auto -mt-24 max-w-3xl">
        <form
          onSubmit={search}
          className="flex flex-col gap-2 rounded-xl border border-zinc-200/90 bg-white p-2.5 shadow-xl sm:flex-row"
        >
          <div className="relative flex flex-1 items-center">
            <Search className="ml-3 h-4 w-4 shrink-0 text-zinc-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by room name or location..."
              className="w-full bg-transparent px-3 py-2.5 text-sm text-[#141312] outline-none placeholder:text-zinc-400"
            />
          </div>
          <button type="submit" className="btn btn-primary px-6 py-2.5">
            Search
          </button>
          <Link to="/rooms" className="btn btn-outline px-5 py-2.5">
            All rooms
          </Link>
        </form>
      </section>

      {/* Locations Section */}
      <section className="space-y-5">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold tracking-widest text-brand-700 uppercase">Locations</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#141312] sm:text-3xl">
              Discover the Neighborhoods
            </h2>
          </div>
          <Link
            to="/rooms"
            className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800"
          >
            See all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {locationCards.map(({ name, query, image, position }) => (
            <Link
              key={name}
              to={`/rooms?location=${encodeURIComponent(query)}`}
              className="group relative flex h-48 items-end overflow-hidden rounded-xl bg-gradient-to-tr from-[#141312] via-brand-900 to-brand-700 p-4 text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              {image && (
                <img
                  src={image}
                  alt={name}
                  className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105 ${position}`}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/10 transition group-hover:from-black/75" />
              <div className="relative z-10 flex items-center gap-1.5">
                <MapPin className="h-4 w-4 shrink-0 text-brand-300" />
                <span className="truncate text-sm font-semibold drop-shadow-xs sm:text-base">{name}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Vacant / Recent Rooms */}
      <section className="space-y-5">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold tracking-widest text-brand-700 uppercase">Available Now</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#141312] sm:text-3xl">
              Featured Rooms
            </h2>
          </div>
          <Link
            to="/rooms?status=vacant"
            className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:text-brand-800"
          >
            View all rooms <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading && <p className="text-sm text-zinc-500">Loading rooms…</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
        {Array.isArray(data?.data) && data.data.length === 0 && (
          <p className="text-sm text-zinc-500">No vacant rooms right now.</p>
        )}

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.isArray(data?.data) &&
            data.data.map((room) => <RoomCard key={room.id} room={room} />)}
        </div>
      </section>
    </div>
  )
}