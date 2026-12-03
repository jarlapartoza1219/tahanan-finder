import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './routes/ProtectedRoute'
import Home from './pages/public/Home'
import Rooms from './pages/public/Rooms'
import RoomDetails from './pages/public/RoomDetails'
import Login from './pages/public/Login'
import Register from './pages/public/Register'
import About from './pages/public/About'
import Contact from './pages/public/Contact'
import NotFound from './pages/public/NotFound'
import AdminLayout from './components/AdminLayout'
import AdminDashboard from './pages/admin/Dashboard'
import AdminRooms from './pages/admin/Rooms'
import AdminApplications from './pages/admin/Applications'
import AdminTenants from './pages/admin/Tenants'
import AdminPayments from './pages/admin/Payments'
import AdminUsers from './pages/admin/Users'
import AdminReports from './pages/admin/Reports'
import AdminActivity from './pages/admin/ActivityLog'
import AdminSettings from './pages/admin/Settings'
import ApplyForm from './pages/user/ApplyForm'
import MyApplications from './pages/user/MyApplications'
import ApplicationDetails from './pages/user/ApplicationDetails'
import MyPayments from './pages/user/MyPayments'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Public */}
        <Route path="/" element={<Home />} />
        <Route path="/rooms" element={<Rooms />} />
        <Route path="/rooms/:id" element={<RoomDetails />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Applicants only */}
        <Route element={<ProtectedRoute roles={['user']} />}>
          <Route path="/apply/:roomId" element={<ApplyForm />} />
          <Route path="/my-applications" element={<MyApplications />} />
          <Route path="/my-applications/:id" element={<ApplicationDetails />} />
          <Route path="/my-payments" element={<MyPayments />} />
        </Route>

        {/* Admin only */}
        <Route element={<ProtectedRoute roles={['admin']} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="rooms" element={<AdminRooms />} />
            <Route path="applications" element={<AdminApplications />} />
            <Route path="tenants" element={<AdminTenants />} />
            <Route path="payments" element={<AdminPayments />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="reports" element={<AdminReports />} />
            <Route path="activity" element={<AdminActivity />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
        </Route>

        <Route path="/home" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
