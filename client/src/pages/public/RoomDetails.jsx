import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft, ImageOff, MapPin, User } from 'lucide-react'
import StatusBadge from '../../components/StatusBadge'
import { useAuth } from '../../context/useAuth'
import { useFetch } from '../../hooks/useFetch'
import { bedsText, peso, roomType, roomTypeLong } from '../../utils/format'

const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_BACKEND_URL ||
  'https://tahananfinder.onrender.com'
).replace(/\/+$/, '')

function resolveImageUrl(imagePath) {
  if (!imagePath) return ''
  if (/^https?:\/\//i.test(imagePath)) return imagePath
  return `${API_BASE_URL}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`
}

export default function RoomDetails() {
  const { id } = useParams()
  const { user } = useAuth()
  const location = useLocation()
  const { data, loading, error } = useFetch(`/rooms/${id}`)
  const [selected, setSelected] = useState(null)

  if (loading) return <p className="text-zinc-500">Loading room…</p>
  if (error) {
    return (
      <div className="space-y-4">
        <p className="text-red-600">{error}</p>
        <Link to="/rooms" className="btn btn-outline">Back to rooms</Link>
      </div>
    )
  }

  const room = data.data
  const current = room.images.find((i) => i.id === selected) || room.images[0]
  const taken = room.occupants || 0

  return (
    <div className="space-y-6">
      <Link to="/rooms" className="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-brand-700">
        <ArrowLeft className="h-4 w-4" /> Back to rooms
      </Link>

      <div className="grid gap-8 lg:grid-cols-5">
        <div className="space-y-3 lg:col-span-3">
          <div className="flex h-80 items-center justify-center overflow-hidden rounded-xl bg-zinc-100">
            {current ? (
              <img src={resolveImageUrl(current.image_path)} alt={room.title} className="h-full w-full object-cover" />
            ) : (
              <ImageOff className="h-10 w-10 text-zinc-300" />
            )}
          </div>
          {room.images.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {room.images.map((img) => (
                <button
                  key={img.id}
                  onClick={() => setSelected(img.id)}
                  className={`h-16 w-20 overflow-hidden rounded-lg border-2 ${
                    img.id === current.id ? 'border-brand-600' : 'border-transparent'
                  }`}
                >
                  <img src={resolveImageUrl(img.image_path)} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card space-y-4 self-start p-6 lg:col-span-2">
          <div className="flex items-start justify-between gap-2">
            <h1 className="text-2xl font-bold">{room.title}</h1>
            <StatusBadge status={room.status} />
          </div>

          <div>
            <p className="text-3xl font-bold text-brand-700">
              {peso(room.price)}
              <span className="text-sm font-normal text-zinc-500"> per person / month</span>
            </p>
            {room.capacity > 1 && (
              <p className="mt-1 text-xs text-zinc-500">
                Shared by up to {room.capacity}, so the price for each person is lower than a Solo room.
              </p>
            )}
          </div>

          <p className="flex items-center gap-2 text-sm text-zinc-600">
            <MapPin className="h-4 w-4" /> {room.location}
          </p>

          {/* One circle per bed: gray = taken, red outline = free */}
          <div>
            <p className="mb-2 text-sm font-medium text-zinc-700">
              {roomTypeLong(room.capacity)} · {bedsText(room)}
            </p>
            <div className="flex flex-wrap gap-2" role="img" aria-label={`${taken} of ${room.capacity} beds taken`}>
              {Array.from({ length: room.capacity }, (_, i) => (
                <span
                  key={i}
                  className={`flex h-8 w-8 items-center justify-center rounded-full ${
                    i < taken ? 'bg-zinc-300 text-zinc-600' : 'bg-brand-50 text-brand-700 ring-1 ring-brand-300'
                  }`}
                >
                  <User className="h-4 w-4" />
                </span>
              ))}
            </div>
            <p className="mt-2 text-xs text-zinc-500">
              {taken} of {room.capacity} bed{room.capacity === 1 ? '' : 's'} taken
              {room.capacity > 1 && ' · The owner assigns your bed when you move in.'}
            </p>
          </div>

          {room.description && <p className="whitespace-pre-line text-sm text-zinc-600">{room.description}</p>}

          {room.status !== 'vacant' ? (
            <div className="space-y-2 rounded-lg bg-zinc-100 p-3 text-sm text-zinc-600">
              <p>
                {room.status === 'maintenance'
                  ? 'This room is under maintenance right now.'
                  : 'This room is full right now.'}
              </p>
              <Link to={`/rooms?capacity=${room.capacity}&status=vacant`} className="font-medium text-brand-700 hover:underline">
                See other {roomType(room.capacity).toLowerCase()} rooms with free beds
              </Link>
            </div>
          ) : !user ? (
            <Link to="/login" state={{ from: location.pathname }} className="btn btn-primary w-full">
              Log in to apply
            </Link>
          ) : user.role === 'user' ? (
            <Link to={`/apply/${room.id}`} className="btn btn-primary w-full">
              Apply for this room
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  )
}