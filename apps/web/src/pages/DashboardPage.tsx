import { useEffect, useState } from 'react'
import { Users, Clock, FileText, AlertCircle } from 'lucide-react'
import { CardSpotlight } from '@/components/ui/card-spotlight'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/auth.store'

interface Stats {
  totalEmpleados: number
  empleadosActivos: number
}

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    api.get<{ data: unknown[] }>('/empleados?activo=true').then((res) => {
      setStats({ totalEmpleados: res.data.data?.length ?? 0, empleadosActivos: res.data.data?.length ?? 0 })
    }).catch(() => null)
  }, [])

  const mesActual = new Date().toLocaleString('es-AR', { month: 'long', year: 'numeric' })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-base-content">
          Buenos días, {user?.nombre?.split(' ')[0]}
        </h1>
        <p className="text-base-content/50 text-sm mt-1 capitalize">{mesActual}</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <CardSpotlight>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-base-content/50">Empleados activos</p>
              <p className="text-3xl font-bold text-base-content mt-1">
                {stats?.empleadosActivos ?? '—'}
              </p>
            </div>
            <div className="p-2 bg-primary/10 rounded-lg">
              <Users className="w-5 h-5 text-primary" />
            </div>
          </div>
          <p className="text-xs text-base-content/40 mt-3">Sincronizado con Humand</p>
        </CardSpotlight>

        <CardSpotlight>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-base-content/50">Período actual</p>
              <p className="text-lg font-bold text-base-content mt-1 capitalize">
                {new Date().toLocaleString('es-AR', { month: 'long' })}
              </p>
            </div>
            <div className="p-2 bg-secondary/10 rounded-lg">
              <Clock className="w-5 h-5 text-secondary" />
            </div>
          </div>
          <p className="text-xs text-base-content/40 mt-3">26/05 → 25/06</p>
        </CardSpotlight>

        <CardSpotlight>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-base-content/50">Liquidaciones</p>
              <p className="text-3xl font-bold text-base-content/30 mt-1">—</p>
            </div>
            <div className="p-2 bg-accent/10 rounded-lg">
              <FileText className="w-5 h-5 text-accent" />
            </div>
          </div>
          <p className="text-xs text-base-content/40 mt-3">Módulo en desarrollo</p>
        </CardSpotlight>

        <CardSpotlight>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-base-content/50">Pendientes</p>
              <p className="text-3xl font-bold text-base-content/30 mt-1">—</p>
            </div>
            <div className="p-2 bg-warning/10 rounded-lg">
              <AlertCircle className="w-5 h-5 text-warning" />
            </div>
          </div>
          <p className="text-xs text-base-content/40 mt-3">Sin novedades aún</p>
        </CardSpotlight>
      </div>

      {/* Placeholder módulos futuros */}
      <div className="card bg-base-200 border border-base-300">
        <div className="card-body py-12 items-center text-center gap-2">
          <FileText className="w-10 h-10 text-base-content/20" />
          <p className="text-base-content/40 font-medium">Motor de liquidación</p>
          <p className="text-base-content/30 text-sm">
            Próxima fase — requiere datos maestros (categorías, escalas, CCT)
          </p>
        </div>
      </div>
    </div>
  )
}
