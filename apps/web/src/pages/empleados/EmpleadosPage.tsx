import { useEffect, useState } from 'react'
import { Search, RefreshCw, Users, ChevronDown } from 'lucide-react'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

interface Empleado {
  id: string
  legajo: string
  nombre: string
  apellido: string
  dni: string
  cuil?: string
  sector?: string
  cargo?: string
  turno?: string
  obraSocial?: string
  activo: boolean
  fechaIngreso: string
  categoria?: { codigo: string; nombre: string }
  humandSyncedAt?: string
}

export default function EmpleadosPage() {
  const [empleados, setEmpleados] = useState<Empleado[]>([])
  const [sectores, setSectores] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [search, setSearch] = useState('')
  const [sectorFilter, setSectorFilter] = useState('')
  const [activoFilter, setActivoFilter] = useState<'true' | 'false' | ''>('true')

  const fetchEmpleados = async () => {
    setLoading(true)
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    if (sectorFilter) params.set('sector', sectorFilter)
    if (activoFilter) params.set('activo', activoFilter)

    const [empRes, secRes] = await Promise.all([
      api.get<Empleado[]>(`/empleados?${params}`),
      api.get<string[]>('/empleados/sectores'),
    ])
    setEmpleados(empRes.data)
    setSectores(secRes.data)
    setLoading(false)
  }

  useEffect(() => { fetchEmpleados() }, [search, sectorFilter, activoFilter])

  const handleSync = async () => {
    setSyncing(true)
    try {
      const res = await api.post<{ created: number; updated: number; total: number }>('/empleados/sync')
      alert(`Sync completado: ${res.data.created} creados, ${res.data.updated} actualizados`)
      fetchEmpleados()
    } catch {
      alert('Error al sincronizar con Humand')
    } finally {
      setSyncing(false)
    }
  }

  const lastSync = empleados[0]?.humandSyncedAt
    ? new Date(empleados[0].humandSyncedAt).toLocaleString('es-AR')
    : null

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-base-content flex items-center gap-2">
            <Users className="w-6 h-6 text-primary" />
            Empleados
          </h1>
          {lastSync && (
            <p className="text-xs text-base-content/40 mt-1">Último sync: {lastSync}</p>
          )}
        </div>
        <button
          onClick={handleSync}
          disabled={syncing}
          className="btn btn-outline btn-sm gap-2"
        >
          <RefreshCw className={cn('w-4 h-4', syncing && 'animate-spin')} />
          Sincronizar Humand
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <label className="input input-sm flex items-center gap-2 bg-base-200 border-base-300 w-64">
          <Search className="w-3.5 h-3.5 text-base-content/40" />
          <input
            type="text"
            placeholder="Buscar nombre, legajo, DNI..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="grow"
          />
        </label>

        <select
          className="select select-sm bg-base-200 border-base-300"
          value={sectorFilter}
          onChange={(e) => setSectorFilter(e.target.value)}
        >
          <option value="">Todos los sectores</option>
          {sectores.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <select
          className="select select-sm bg-base-200 border-base-300"
          value={activoFilter}
          onChange={(e) => setActivoFilter(e.target.value as any)}
        >
          <option value="true">Activos</option>
          <option value="false">Inactivos</option>
          <option value="">Todos</option>
        </select>

        <div className="ml-auto text-sm text-base-content/40 self-center">
          {loading ? 'Cargando...' : `${empleados.length} empleados`}
        </div>
      </div>

      {/* Table */}
      <div className="card bg-base-200 border border-base-300 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr className="border-base-300 bg-base-300/50">
                <th className="text-base-content/60 font-medium">Legajo</th>
                <th className="text-base-content/60 font-medium">Apellido y nombre</th>
                <th className="text-base-content/60 font-medium">DNI</th>
                <th className="text-base-content/60 font-medium">Sector</th>
                <th className="text-base-content/60 font-medium">Categoría</th>
                <th className="text-base-content/60 font-medium">Obra Social</th>
                <th className="text-base-content/60 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12">
                    <span className="loading loading-spinner loading-md text-primary" />
                  </td>
                </tr>
              ) : empleados.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-base-content/40">
                    No se encontraron empleados.{' '}
                    {empleados.length === 0 && !search && 'Sincronice con Humand para importar.'}
                  </td>
                </tr>
              ) : (
                empleados.map((emp) => (
                  <tr key={emp.id} className="border-base-300 hover:bg-base-300/30 transition-colors">
                    <td className="font-mono text-sm text-base-content/60">{emp.legajo}</td>
                    <td className="font-medium">
                      {emp.apellido}, {emp.nombre}
                    </td>
                    <td className="text-sm text-base-content/70">{emp.dni}</td>
                    <td className="text-sm text-base-content/70">{emp.sector ?? '—'}</td>
                    <td className="text-sm text-base-content/70">
                      {emp.categoria ? (
                        <span className="badge badge-ghost badge-sm">{emp.categoria.codigo}</span>
                      ) : (
                        <span className="text-base-content/30">—</span>
                      )}
                    </td>
                    <td className="text-sm text-base-content/70">{emp.obraSocial ?? '—'}</td>
                    <td>
                      <span
                        className={cn(
                          'badge badge-sm',
                          emp.activo ? 'badge-success' : 'badge-error',
                        )}
                      >
                        {emp.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
