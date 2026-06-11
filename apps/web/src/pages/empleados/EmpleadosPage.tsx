import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, RefreshCw, Users, Pencil, X, ExternalLink } from 'lucide-react'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

interface Categoria {
  id: string
  codigo: string
  nombre: string
}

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
  jerarquia?: string
  obraSocial?: string
  nroAfiliado?: string
  activo: boolean
  fechaIngreso: string
  fechaEgreso?: string | null
  categoria?: Categoria
  humandSyncedAt?: string
}

interface EditForm {
  categoriaId: string
  cuil: string
  obraSocial: string
  nroAfiliado: string
  cargo: string
  turno: string
  sector: string
  activo: boolean
}

function formatCuil(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (digits.length !== 11) return raw
  return `${digits.slice(0, 2)}-${digits.slice(2, 10)}-${digits.slice(10)}`
}

export default function EmpleadosPage() {
  const navigate = useNavigate()
  const [empleados, setEmpleados] = useState<Empleado[]>([])
  const [sectores, setSectores] = useState<string[]>([])
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [search, setSearch] = useState('')
  const [sectorFilter, setSectorFilter] = useState('')
  const [activoFilter, setActivoFilter] = useState<'true' | 'false' | ''>('true')

  // Edit modal
  const [editingEmp, setEditingEmp] = useState<Empleado | null>(null)
  const [editForm, setEditForm] = useState<EditForm | null>(null)
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState('')
  const firstFieldRef = useRef<HTMLSelectElement>(null)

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

  useEffect(() => {
    fetchEmpleados()
    api.get<Categoria[]>('/categorias').then((r) => setCategorias(r.data))
  }, [search, sectorFilter, activoFilter])

  const handleSync = async () => {
    setSyncing(true)
    try {
      const res = await api.post<{ created: number; updated: number; total: number; sinCuil: number; sinCategoria: number }>('/empleados/sync')
      const { created, updated, sinCuil, sinCategoria } = res.data
      const warnings = [sinCuil && `${sinCuil} sin CUIL`, sinCategoria && `${sinCategoria} sin categoría`].filter(Boolean).join(' · ')
      alert(`Sync completado: ${created} creados, ${updated} actualizados${warnings ? ` · ${warnings}` : ''}`)
      fetchEmpleados()
    } catch {
      alert('Error al sincronizar con Humand')
    } finally {
      setSyncing(false)
    }
  }

  const openEdit = (emp: Empleado) => {
    setEditingEmp(emp)
    setEditForm({
      categoriaId: emp.categoria?.id ?? '',
      cuil: emp.cuil ? formatCuil(emp.cuil) : '',
      obraSocial: emp.obraSocial ?? '',
      nroAfiliado: emp.nroAfiliado ?? '',
      cargo: emp.cargo ?? '',
      turno: emp.turno ?? '',
      sector: emp.sector ?? '',
      activo: emp.activo,
    })
    setEditError('')
    setTimeout(() => firstFieldRef.current?.focus(), 50)
  }

  const closeEdit = () => {
    setEditingEmp(null)
    setEditForm(null)
  }

  const saveEdit = async () => {
    if (!editingEmp || !editForm) return
    setEditSaving(true)
    setEditError('')
    try {
      const cuil = editForm.cuil.trim()
      if (cuil && !/^\d{2}-?\d{7,8}-?\d$/.test(cuil)) {
        setEditError('CUIL inválido. Formato: XX-XXXXXXXX-X')
        setEditSaving(false)
        return
      }
      await api.patch(`/empleados/${editingEmp.id}`, {
        categoriaId: editForm.categoriaId || undefined,
        cuil: cuil || undefined,
        obraSocial: editForm.obraSocial || undefined,
        nroAfiliado: editForm.nroAfiliado || undefined,
        cargo: editForm.cargo || undefined,
        turno: editForm.turno || undefined,
        sector: editForm.sector || undefined,
        activo: editForm.activo,
      })
      closeEdit()
      fetchEmpleados()
    } catch (err: any) {
      setEditError(err.response?.data?.message ?? 'Error al guardar')
    } finally {
      setEditSaving(false)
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
          onChange={(e) => setActivoFilter(e.target.value as 'true' | 'false' | '')}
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
                <th className="text-base-content/60 font-medium">DNI / CUIL</th>
                <th className="text-base-content/60 font-medium">Sector</th>
                <th className="text-base-content/60 font-medium">Categoría</th>
                <th className="text-base-content/60 font-medium">Obra Social</th>
                <th className="text-base-content/60 font-medium">Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-12">
                    <span className="loading loading-spinner loading-md text-primary" />
                  </td>
                </tr>
              ) : empleados.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-base-content/40">
                    No se encontraron empleados.{' '}
                    {!search && 'Sincronice con Humand para importar.'}
                  </td>
                </tr>
              ) : (
                empleados.map((emp) => (
                  <tr key={emp.id} className="border-base-300 hover:bg-base-300/30 transition-colors">
                    <td className="font-mono text-sm text-base-content/60">{emp.legajo}</td>
                    <td className="font-medium">
                      <button
                        onClick={() => navigate(`/empleados/${emp.id}`)}
                        className="hover:text-primary transition-colors flex items-center gap-1.5 group"
                      >
                        {emp.apellido}, {emp.nombre}
                        <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-40 transition-opacity" />
                      </button>
                    </td>
                    <td className="text-sm text-base-content/70">
                      <div>{emp.dni}</div>
                      {emp.cuil ? (
                        <div className="text-xs text-base-content/40 font-mono">{formatCuil(emp.cuil)}</div>
                      ) : (
                        <div className="text-xs text-warning/70">Sin CUIL</div>
                      )}
                    </td>
                    <td className="text-sm text-base-content/70">{emp.sector ?? '—'}</td>
                    <td className="text-sm text-base-content/70">
                      {emp.categoria ? (
                        <span className="badge badge-ghost badge-sm">{emp.categoria.nombre}</span>
                      ) : emp.jerarquia ? (
                        <span className="text-warning/70 text-xs" title={`Jerarquía Humand: "${emp.jerarquia}" — sin match en categorías`}>
                          ⚠ {emp.jerarquia}
                        </span>
                      ) : (
                        <span className="text-base-content/30 text-xs">Sin cat.</span>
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
                    <td>
                      <button
                        onClick={() => openEdit(emp)}
                        className="btn btn-ghost btn-xs"
                        title="Editar empleado"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal edición */}
      {editingEmp && editForm && (
        <dialog className="modal modal-open">
          <div className="modal-box max-w-lg">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="font-bold text-lg">Editar empleado</h3>
                <p className="text-xs text-base-content/50 mt-0.5">
                  {editingEmp.apellido}, {editingEmp.nombre} · Leg. {editingEmp.legajo}
                </p>
              </div>
              <button onClick={closeEdit} className="btn btn-ghost btn-sm btn-circle">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Categoría */}
              <label className="form-control col-span-2">
                <div className="label"><span className="label-text text-sm">Categoría CCT</span></div>
                <select
                  ref={firstFieldRef}
                  className="select select-bordered select-sm"
                  value={editForm.categoriaId}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, categoriaId: e.target.value }))}
                >
                  <option value="">— Sin categoría asignada —</option>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.codigo}] {c.nombre}
                    </option>
                  ))}
                </select>
              </label>

              {/* CUIL */}
              <label className="form-control col-span-2">
                <div className="label">
                  <span className="label-text text-sm">CUIL</span>
                  <span className="label-text-alt text-base-content/40">XX-XXXXXXXX-X</span>
                </div>
                <input
                  type="text"
                  className="input input-bordered input-sm font-mono"
                  value={editForm.cuil}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, cuil: e.target.value }))}
                  placeholder="20-12345678-9"
                  maxLength={13}
                />
              </label>

              {/* Obra social */}
              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Obra social</span></div>
                <input
                  type="text"
                  className="input input-bordered input-sm"
                  value={editForm.obraSocial}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, obraSocial: e.target.value }))}
                  placeholder="Ej: OSUTHGRA"
                  maxLength={100}
                />
              </label>

              {/* Nro afiliado */}
              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Nro. afiliado</span></div>
                <input
                  type="text"
                  className="input input-bordered input-sm"
                  value={editForm.nroAfiliado}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, nroAfiliado: e.target.value }))}
                  placeholder="Opcional"
                  maxLength={20}
                />
              </label>

              {/* Cargo */}
              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Cargo / Puesto</span></div>
                <input
                  type="text"
                  className="input input-bordered input-sm"
                  value={editForm.cargo}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, cargo: e.target.value }))}
                  placeholder="Ej: Operario de línea"
                  maxLength={100}
                />
              </label>

              {/* Turno */}
              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Turno</span></div>
                <input
                  type="text"
                  className="input input-bordered input-sm"
                  value={editForm.turno}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, turno: e.target.value }))}
                  placeholder="Ej: Mañana, Tarde, Nocturno"
                  maxLength={50}
                />
              </label>

              {/* Sector */}
              <label className="form-control col-span-2">
                <div className="label"><span className="label-text text-sm">Sector</span></div>
                <input
                  type="text"
                  className="input input-bordered input-sm"
                  value={editForm.sector}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, sector: e.target.value }))}
                  placeholder="Ej: Producción, Administración"
                  maxLength={100}
                />
              </label>

              {/* Estado activo */}
              <label className="flex items-center gap-3 cursor-pointer py-1 col-span-2">
                <input
                  type="checkbox"
                  className="toggle toggle-primary toggle-sm"
                  checked={editForm.activo}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, activo: e.target.checked }))}
                />
                <span className="text-sm">Empleado activo</span>
              </label>
            </div>

            {editError && (
              <p className="text-error text-sm mt-3">{editError}</p>
            )}

            <div className="modal-action">
              <button onClick={closeEdit} className="btn btn-ghost btn-sm">Cancelar</button>
              <button onClick={saveEdit} disabled={editSaving} className="btn btn-primary btn-sm">
                {editSaving ? <span className="loading loading-spinner loading-xs" /> : 'Guardar cambios'}
              </button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={closeEdit} />
        </dialog>
      )}
    </div>
  )
}
