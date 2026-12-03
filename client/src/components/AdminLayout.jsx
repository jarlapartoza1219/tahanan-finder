import { NavLink, Outlet } from 'react-router-dom'
import { ClipboardList, DoorOpen, FileSpreadsheet, History, LayoutDashboard, Settings, UserCog, Users, Wallet } from 'lucide-react'

const LINKS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/rooms', label: 'Rooms', icon: DoorOpen },
  { to: '/admin/applications', label: 'Applications', icon: ClipboardList },
  { to: '/admin/tenants', label: 'Tenants', icon: Users },
  { to: '/admin/payments', label: 'Payments', icon: Wallet },
  { to: '/admin/users', label: 'Users', icon: UserCog },
  { to: '/admin/reports', label: 'Reports', icon: FileSpreadsheet },
  { to: '/admin/activity', label: 'Activity log', icon: History },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

export default function AdminLayout() {
  return (
    <div className="grid gap-6 lg:grid-cols-[13rem_1fr]">
      <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:self-start lg:sticky lg:top-20" aria-label="Admin">
        {LINKS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive ? 'bg-brand-50 text-brand-700' : 'text-zinc-600 hover:bg-zinc-100'
              }`
            }
          >
            <Icon className="h-4 w-4" /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="min-w-0 space-y-6">
        <Outlet />
      </div>
    </div>
  )
}
