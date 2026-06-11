import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { DashboardLayout } from '@/components/layouts/DashboardLayout'
import { AuthLayout } from '@/components/layouts/AuthLayout'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { RoleProtectedRoute } from '@/components/RoleProtectedRoute'
import { LoginPage } from '@/pages/LoginPage'

const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const EmpleadosPage = lazy(() => import('@/pages/empleados/EmpleadosPage'))
const EmpleadoDetallePage = lazy(() => import('@/pages/empleados/EmpleadoDetallePage'))
const CategoriasPage = lazy(() => import('@/pages/categorias/CategoriasPage'))
const FeriadosPage = lazy(() => import('@/pages/feriados/FeriadosPage'))
const ConfiguracionPage = lazy(() => import('@/pages/configuracion/ConfiguracionPage'))
const PeriodosPage = lazy(() => import('@/pages/periodos/PeriodosPage'))
const PeriodoDetallePage = lazy(() => import('@/pages/periodos/PeriodoDetallePage'))
const ReportesPage = lazy(() => import('@/pages/reportes/ReportesPage'))

function PageLoader() {
  return (
    <div className="flex items-center justify-center h-full min-h-[60vh]">
      <span className="loading loading-spinner loading-md text-primary" />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/empleados" element={<EmpleadosPage />} />
              <Route path="/empleados/:id" element={<EmpleadoDetallePage />} />
              <Route path="/categorias" element={<CategoriasPage />} />
              <Route path="/feriados" element={<FeriadosPage />} />
              <Route element={<RoleProtectedRoute roles={['ADMIN']} />}>
                <Route path="/configuracion" element={<ConfiguracionPage />} />
              </Route>
              <Route path="/periodos" element={<PeriodosPage />} />
              <Route path="/periodos/:id" element={<PeriodoDetallePage />} />
              <Route path="/reportes" element={<ReportesPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
