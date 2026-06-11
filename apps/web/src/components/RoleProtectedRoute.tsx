import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'

type Rol = 'ADMIN' | 'RRHH' | 'CONSULTA'

interface Props {
  roles: Rol[]
}

export function RoleProtectedRoute({ roles }: Props) {
  const user = useAuthStore((s) => s.user)
  if (!user || !roles.includes(user.rol)) {
    return <Navigate to="/dashboard" replace />
  }
  return <Outlet />
}
