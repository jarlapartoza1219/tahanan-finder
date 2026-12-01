import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  CreditCard,
  FileText,
  House,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  User,
  UserPlus,
  X,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { SITE } from '../content/site'

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/rooms', label: 'Browse rooms' },
  { to: '/about', label: 'About us' },
  { to: '/contact', label: 'Contact' },
]

const drawerLinkClass = ({ isActive }) =>
  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
    isActive
      ? 'bg-brand-100 text-brand-800'
      : 'text-[#141312] hover:bg-brand-50 hover:text-brand-700'
  }`

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const width = pathname.startsWith('/admin') ? 'max-w-7xl' : 'max-w-6xl'

  // Pages that start with a full-screen dark-overlaid hero image
  const hasFullHero = pathname === '/' || pathname === '/about' || pathname === '/contact'
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [pathname])

  // True when sitting transparently over the full-screen hero photo
  const isTransparent = hasFullHero && !scrolled

  const here = pathname + search
  const [openAt, setOpenAt] = useState(null)
  const menuOpen = openAt === here
  const closeMenu = () => setOpenAt(null)

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape') setOpenAt(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [menuOpen])

  async function handleLogout() {
    closeMenu()
    await logout()
    navigate('/')
  }

  const topLinkClass = ({ isActive }) =>
    `whitespace-nowrap px-1 py-1.5 text-sm font-medium transition border-b-2 ${
      isTransparent
        ? isActive
          ? 'border-white text-white'
          : 'border-transparent text-white/85 hover:text-white'
        : isActive
          ? 'border-brand-700 text-brand-700'
          : 'border-transparent text-[#141312]/80 hover:text-brand-700'
    }`

  return (
    <div className="flex min-h-screen flex-col">
     <header
        className={`top-0 right-0 left-0 z-30 transition-all duration-300 ${
          hasFullHero ? 'fixed' : 'sticky'
        } ${
          isTransparent
            ? 'border-b border-white/15 bg-transparent text-white'
            : 'border-b border-zinc-200/80 bg-[#f7f5f0]/95 text-[#141312] shadow-xs backdrop-blur-md'
        }`}
      >
        <div className={`mx-auto flex ${width} items-center justify-between gap-4 px-4 py-4`}>
          {/* Top Left: Brand Logo */}
          <Link
            to="/"
            className={`flex items-center gap-2 text-xl font-bold tracking-tight transition ${
              isTransparent ? 'text-white drop-shadow-xs' : 'text-brand-800'
            }`}
          >
            <House className="h-5 w-5" />
            <span>{SITE.name}</span>
          </Link>

          {/* Center: Navigation Links (Desktop) */}
          <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
            {NAV.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end} className={topLinkClass}>
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Top Right: Browse Rooms Button + Burger Menu */}
          <div className="flex items-center gap-3">
            <Link
              to="/rooms"
              className={`hidden rounded-md border px-3.5 py-1.5 text-xs font-medium tracking-wide transition sm:inline-flex ${
                isTransparent
                  ? 'border-white/70 text-white hover:bg-white hover:text-[#141312]'
                  : 'border-[#141312] text-[#141312] hover:bg-[#141312] hover:text-white'
              }`}
            >
              Browse rooms
            </Link>

            <button
              type="button"
              onClick={() => setOpenAt(here)}
              aria-label="Open account menu"
              aria-expanded={menuOpen}
              className={`rounded-lg p-2 transition ${
                isTransparent
                  ? 'text-white hover:bg-white/15'
                  : 'text-[#141312] hover:bg-zinc-200/70 hover:text-brand-700'
              }`}
            >
              <Menu className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Mobile secondary nav row */}
        <nav
          aria-label="Main (mobile)"
          className={`flex justify-around border-t px-2 py-1.5 md:hidden ${
            isTransparent ? 'border-white/15 bg-black/25 backdrop-blur-xs' : 'border-zinc-200'
          }`}
        >
          {NAV.map(({ to, label, end }) => (
            <NavLink key={to} to={to} end={end} className={topLinkClass}>
              {label}
            </NavLink>
          ))}
        </nav>
      </header>

      {menuOpen && (
        <div
          onClick={closeMenu}
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-xs"
          aria-hidden="true"
        />
      )}

      {/* Slide-over Drawer (Account name -> My applications -> My payments -> Log out) */}
      <aside
        aria-label="Account menu"
        className={`fixed top-0 right-0 z-50 flex h-full w-72 flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${
          menuOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-zinc-200 px-5">
          <span className="text-xs font-semibold tracking-wider text-zinc-500 uppercase">Menu</span>
          <button
            type="button"
            onClick={closeMenu}
            aria-label="Close menu"
            className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-[#141312]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col divide-y divide-zinc-100 px-3 py-2">
          {user && (
            <div className="flex items-center gap-3 px-3 py-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-800">
                <User className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#141312]">{user.full_name}</p>
                <p className="text-xs text-zinc-500 capitalize">
                  {user.role === 'admin' ? 'Administrator' : user.user_type || 'Member'}
                </p>
              </div>
            </div>
          )}

          {user?.role === 'admin' && (
            <nav className="flex flex-col gap-1 py-2">
              <NavLink to="/admin" onClick={closeMenu} className={drawerLinkClass}>
                <LayoutDashboard className="h-4 w-4 text-zinc-400" />
                <span>Dashboard</span>
              </NavLink>
            </nav>
          )}

          {user?.role === 'user' && (
            <nav className="flex flex-col gap-1 py-2">
              <NavLink to="/my-applications" onClick={closeMenu} className={drawerLinkClass}>
                <FileText className="h-4 w-4 text-zinc-400" />
                <span>My applications</span>
              </NavLink>
              <NavLink to="/my-payments" onClick={closeMenu} className={drawerLinkClass}>
                <CreditCard className="h-4 w-4 text-zinc-400" />
                <span>My payments</span>
              </NavLink>
            </nav>
          )}

          <div className="flex flex-col gap-1 py-2">
            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-brand-700 transition hover:bg-brand-50"
              >
                <LogOut className="h-4 w-4" />
                <span>Log out</span>
              </button>
            ) : (
              <>
                <NavLink to="/login" onClick={closeMenu} className={drawerLinkClass}>
                  <LogIn className="h-4 w-4 text-zinc-400" />
                  <span>Log in</span>
                </NavLink>
                <NavLink to="/register" onClick={closeMenu} className={drawerLinkClass}>
                  <UserPlus className="h-4 w-4 text-zinc-400" />
                  <span>Sign up</span>
                </NavLink>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* No top padding on full-hero pages so the picture starts at the very top edge */}
      <main className={`mx-auto w-full ${width} flex-1 px-4 ${hasFullHero ? 'pb-12' : 'py-8'}`}>
        <Outlet />
      </main>

      <footer className="border-t-2 border-brand-700 bg-[#141312] py-8 text-center text-sm text-zinc-400">
        <p className="font-semibold text-white">{SITE.name}</p>
        <p className="mt-1">{SITE.tagline}</p>
        <p className="mt-3 space-x-5">
          <Link to="/about" className="transition hover:text-brand-300">About us</Link>
          <Link to="/contact" className="transition hover:text-brand-300">Contact</Link>
        </p>
      </footer>
    </div>
  )
}