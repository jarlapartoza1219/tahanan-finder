import { Link } from 'react-router-dom'
import { ImageOff, MapPin, Users } from 'lucide-react'
import StatusBadge from './StatusBadge'
import { bedsText, peso, roomType } from '../utils/format'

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

export default function RoomCard({ room }) {
  const imageSrc = resolveImageUrl(room.image)

  return (
    <Link
      to={`/rooms/${room.id}`}
      className="card group overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex h-44 items-center justify-center bg-zinc-100">
        {imageSrc ? (
          <img src={imageSrc} alt={room.title} className="h-full w-full object-cover" />
        ) : (
          <ImageOff className="h-8 w-8 text-zinc-300" />
        )}
      </div>
      <div className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold group-hover:text-brand-700">{room.title}</h3>
          <StatusBadge status={room.status} />
        </div>
        <p className="flex items-center gap-1 text-sm text-zinc-500">
          <MapPin className="h-4 w-4" /> {room.location}
        </p>
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">
            <Users className="h-3.5 w-3.5" /> {roomType(room.capacity)}
          </span>
          <span className="text-xs text-zinc-500">{bedsText(room)}</span>
        </p>
        <p className="pt-1 text-lg font-bold text-brand-700">
          {peso(room.price)}
          <span className="text-xs font-normal text-zinc-500"> per person / month</span>
        </p>
      </div>
    </Link>
  )
}