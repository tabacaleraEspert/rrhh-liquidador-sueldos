import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Layers,
  CalendarDays,
  FileText,
  BarChart3,
  Settings,
  LogOut,
  Building2,
} from 'lucide-react'
import { useAuthStore } from '@/store/auth.store'
import { api } from '@/lib/api'

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/empleados', icon: Users, label: 'Empleados' },
  { to: '/categorias', icon: Layers, label: 'Categorías' },
  { to: '/feriados', icon: CalendarDays, label: 'Feriados' },
  { to: '/periodos', icon: FileText, label: 'Liquidaciones' },
  { to: '/recibos', icon: FileText, label: 'Recibos', disabled: true },
  { to: '/reportes', icon: BarChart3, label: 'Reportes' },
  { to: '/configuracion', icon: Settings, label: 'Configuración' },
]

export function DashboardLayout() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await api.post('/auth/logout').catch(() => null)
    logout()
    navigate('/login')
  }

  return (
    <div className="flex h-screen bg-base-100 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 flex flex-col bg-base-200 border-r border-base-300">
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-base-300">
          <div className="p-2 bg-primary/10 rounded-lg">
            <Building2 className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold text-base-content leading-tight">Liquidador</p>
            <p className="text-xs text-base-content/50">Tabacalera Espert</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {navItems.map(({ to, icon: Icon, label, disabled }) =>
            disabled ? (
              <div
                key={to}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-base-content/30 cursor-not-allowed"
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
                <span className="ml-auto text-[10px] bg-base-300 text-base-content/40 px-1.5 py-0.5 rounded">
                  pronto
                </span>
              </div>
            ) : (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                    isActive
                      ? 'bg-primary/15 text-primary font-medium'
                      : 'text-base-content/70 hover:bg-base-300 hover:text-base-content'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </NavLink>
            ),
          )}
        </nav>

        {/* User */}
        <div className="px-3 py-4 border-t border-base-300">
          <div className="flex items-center gap-3 px-3 py-2 rounded-lg mb-1">
            <div className="avatar placeholder">
              <div className="bg-primary/20 text-primary rounded-full w-8">
                <span className="text-xs font-semibold">
                  {user?.nombre?.charAt(0).toUpperCase()}
                </span>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-base-content truncate">{user?.nombre}</p>
              <p className="text-xs text-base-content/50 truncate">{user?.rol}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm text-base-content/60 hover:bg-base-300 hover:text-error transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto px-8 py-6">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
