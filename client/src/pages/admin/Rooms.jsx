import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Images, ImageOff, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import api from '../../api/client'
import ConfirmModal from '../../components/ConfirmModal'
import DataTable from '../../components/DataTable'
import Field from '../../components/Field'
import FilterBar from '../../components/FilterBar'
import IconButton from '../../components/IconButton'
import Modal from '../../components/Modal'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import StatusBadge from '../../components/StatusBadge'
import { useAsync } from '../../hooks/useAsync'
import { useFetch } from '../../hooks/useFetch'
import { useListQuery } from '../../hooks/useListQuery'
import { ROOM_TYPES, peso, roomType } from '../../utils/format'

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

function RoomFormModal({ room, onClose, onSaved }) {
  const editing = Boolean(room)
  const [form, setForm] = useState({
    title: room?.title || '',
    location: room?.location || '',
    description: room?.description || '',
    price: room?.price ?? '',
    capacity: room?.capacity ?? 1,
    status: room?.status === 'maintenance' ? 'maintenance' : 'vacant',
  })
  const [clientErrors, setClientErrors] = useState({})
  const { busy, error, errors, run } = useAsync()

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  const err = (name) => clientErrors[name] || errors[name]

  async function submit(e) {
    e.preventDefault()
    const v = {}
    if (form.title.trim().length < 2) v.title = 'Enter a room name (at least 2 characters).'
    if (form.location.trim().length < 2) v.location = 'Enter the location (at least 2 characters).'
    if (!(Number(form.price) > 0)) v.price = 'Enter a monthly price greater than 0.'
    const cap = Number(form.capacity)
    if (!ROOM_TYPES.includes(cap)) v.capacity = 'Choose Solo, 2, 4, 6 or 8 people.'
    setClientErrors(v)
    if (Object.keys(v).length) return

    const body = { ...form, price: Number(form.price), capacity: cap }
    const ok = await run(() => (editing ? api.put(`/rooms/${room.id}`, body) : api.post('/rooms', body)))
    if (ok) onSaved()
  }

  return (
    <Modal title={editing ? `Edit ${room.title}` : 'Add room'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && !Object.keys(errors).length && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <Field label="Room name" required error={err('title')} hint="e.g. Room 101, Single with balcony">
          <input name="title" value={form.title} onChange={onChange} maxLength={120} className="input" />
        </Field>
        <Field label="Location" required error={err('location')} hint="Barangay, street, or area.">
          <input name="location" value={form.location} onChange={onChange} maxLength={150} className="input" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Price per person (₱/month)" required error={err('price')} hint="Larger rooms should cost less per person.">
            <input name="price" type="number" min="0" step="0.01" value={form.price} onChange={onChange} className="input" />
          </Field>
          <Field label="Room type" required error={err('capacity')}
            hint={editing && room.occupants ? `${room.occupants} tenant${room.occupants === 1 ? '' : 's'} live here now.` : 'How many people share the room.'}>
            <select name="capacity" value={form.capacity} onChange={onChange} className="input">
              {ROOM_TYPES.map((n) => <option key={n} value={n}>{n === 1 ? 'Solo (1 person)' : `${n} persons`}</option>)}
            </select>
          </Field>
          <Field label="Status" error={err('status')} hint="“Full” is set automatically when every bed is taken.">
            <select name="status" value={form.status} onChange={onChange} className="input">
              <option value="vacant">Open for applications</option>
              <option value="maintenance">Under maintenance</option>
            </select>
          </Field>
        </div>
        <Field label="Description" error={err('description')} hint={`Optional. ${form.description.length}/2000`}>
          <textarea name="description" rows={3} maxLength={2000} value={form.description} onChange={onChange} className="input" />
        </Field>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save room'}</button>
        </div>
      </form>
    </Modal>
  )
}

function RoomImagesModal({ room, onClose, onChanged }) {
  const { data, loading, error, reload } = useFetch(`/rooms/${room.id}`)
  const { busy, error: actionError, run } = useAsync()
  const [fileError, setFileError] = useState('')
  const images = data?.data.images || []

  async function change(fn) {
    if (await run(fn)) {
      reload()
      onChanged()
    }
  }

  async function upload(e) {
    const files = Array.from(e.target.files)
    e.target.value = '' // lets the same file be chosen again later
    setFileError('')
    if (!files.length) return
    if (files.length > 5) return setFileError('Choose up to 5 images at a time.')
    if (files.some((f) => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type))) {
      return setFileError('Only JPG, PNG or WEBP images are allowed.')
    }
    const big = files.find((f) => f.size > 2 * 1024 * 1024)
    if (big) return setFileError(`${big.name} is larger than 2 MB.`)

    const body = new FormData()
    files.forEach((f) => body.append('images', f))
    change(() => api.post(`/rooms/${room.id}/images`, body))
  }

  return (
    <Modal title={`Photos: ${room.title}`} onClose={onClose} wide>
      <div className="space-y-4">
        <div>
          <label className="btn btn-primary cursor-pointer">
            <Plus className="h-4 w-4" /> Upload photos
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={upload} disabled={busy} className="sr-only" />
          </label>
          <p className="mt-2 text-xs text-zinc-500">JPG, PNG or WEBP · up to 2 MB each · 5 at a time · 8 per room.</p>
        </div>

        {(fileError || actionError || error) && (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{fileError || actionError || error}</p>
        )}

        {loading ? (
          <p className="text-zinc-500">Loading…</p>
        ) : images.length === 0 ? (
          <p className="rounded-lg bg-zinc-50 p-6 text-center text-sm text-zinc-500">No photos yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {images.map((img) => (
              <div key={img.id} className="overflow-hidden rounded-lg border border-zinc-200">
                <img src={resolveImageUrl(img.image_path)} alt="" className="h-28 w-full object-cover" />
                <div className="flex items-center justify-between p-2">
                  {img.is_primary ? (
                    <span className="flex items-center gap-1 text-xs font-medium text-brand-700"><Star className="h-3 w-3" /> Main photo</span>
                  ) : (
                    <button className="text-xs text-brand-700 hover:underline" disabled={busy}
                      onClick={() => change(() => api.patch(`/rooms/${room.id}/images/${img.id}/primary`))}>
                      Make main
                    </button>
                  )}
                  <IconButton icon={Trash2} label="Delete photo" danger
                    onClick={() => change(() => api.delete(`/rooms/${room.id}/images/${img.id}`))} />
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="flex justify-end"><button className="btn btn-outline" onClick={onClose}>Done</button></div>
      </div>
    </Modal>
  )
}

export default function Rooms() {
  const [params] = useSearchParams()
  const list = useListQuery({
    q: '', location: params.get('location') || '', capacity: params.get('capacity') || '', status: params.get('status') || '',
  })
  const { data, loading, error, reload } = useFetch(`/rooms?${list.qs}`)
  const { data: locations } = useFetch('/rooms/locations')
  const [modal, setModal] = useState(null) // { type: 'form' | 'images' | 'delete', room? }

  const close = () => setModal(null)
  const saved = () => { close(); reload() }

  const columns = [
    {
      header: 'Photo',
      cell: (r) => {
        const src = resolveImageUrl(r.image)
        return src
          ? <img src={src} alt="" className="h-10 w-14 rounded object-cover" />
          : <div className="flex h-10 w-14 items-center justify-center rounded bg-zinc-100"><ImageOff className="h-4 w-4 text-zinc-300" /></div>
      },
    },
    { header: 'Room', cell: (r) => <><p className="font-medium">{r.title}</p><p className="text-xs text-zinc-500">{r.location}</p></> },
    { header: 'Type', cell: (r) => roomType(r.capacity) },
    { header: 'Price / person', cell: (r) => peso(r.price) },
    { header: 'Beds taken', cell: (r) => `${r.occupants} / ${r.capacity}` },
    { header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
    {
      header: 'Actions', className: 'text-right',
      cell: (r) => (
        <div className="flex justify-end">
          <IconButton icon={Images} label="Manage photos" onClick={() => setModal({ type: 'images', room: r })} />
          <IconButton icon={Pencil} label="Edit room" onClick={() => setModal({ type: 'form', room: r })} />
          <IconButton icon={Trash2} label="Delete room" danger onClick={() => setModal({ type: 'delete', room: r })} />
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Rooms">
        <button className="btn btn-primary" onClick={() => setModal({ type: 'form' })}><Plus className="h-4 w-4" /> Add room</button>
      </PageHeader>

      <FilterBar onSubmit={list.submit} onReset={list.reset}>
        <Field label="Search" className="min-w-48 flex-1">
          <input name="q" value={list.draft.q} onChange={list.onDraft} placeholder="Room name or location" className="input" />
        </Field>
        <Field label="Location">
          <select name="location" value={list.draft.location} onChange={list.onInstant} className="input">
            <option value="">All locations</option>
            {locations?.data.map((l) => <option key={l}>{l}</option>)}
          </select>
        </Field>
        <Field label="Room type">
          <select name="capacity" value={list.draft.capacity} onChange={list.onInstant} className="input">
            <option value="">All types</option>
            {ROOM_TYPES.map((n) => <option key={n} value={n}>{roomType(n)}</option>)}
          </select>
        </Field>
        <Field label="Availability">
          <select name="status" value={list.draft.status} onChange={list.onInstant} className="input">
            <option value="">All</option>
            <option value="vacant">Available (free beds)</option>
            <option value="occupied">Full</option>
            <option value="maintenance">Maintenance</option>
          </select>
        </Field>
      </FilterBar>

      {loading && <p className="text-zinc-500">Loading…</p>}
      {error && <p className="text-red-600">{error}</p>}
      {data && (
        <>
          <DataTable columns={columns} rows={data.data} empty="No rooms found." />
          <Pagination pagination={data.pagination} onPage={list.setPage} />
        </>
      )}

      {modal?.type === 'form' && <RoomFormModal room={modal.room} onClose={close} onSaved={saved} />}
      {modal?.type === 'images' && <RoomImagesModal room={modal.room} onClose={close} onChanged={reload} />}
      {modal?.type === 'delete' && (
        <ConfirmModal title="Delete room?" confirmText="Delete room" danger onClose={close} onDone={saved}
          onConfirm={() => api.delete(`/rooms/${modal.room.id}`)}>
          <p><strong>{modal.room.title}</strong> and its photos will be permanently deleted, along with its applications.
            Rooms that have tenant records cannot be deleted.</p>
        </ConfirmModal>
      )}
    </>
  )
}