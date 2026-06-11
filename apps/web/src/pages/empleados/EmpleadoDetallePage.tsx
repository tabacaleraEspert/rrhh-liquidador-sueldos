import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Pencil, User, Briefcase, Calendar, Database, X,
  ClipboardList, Clock,
} from 'lucide-react'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

// ── Tipos ─────────────────────────────────────────────────────────────────────

interface EscalaVigente {
  salarioBasico: string
  vigenciaDesde: string
}

interface Categoria {
  id: string
  codigo: string
  nombre: string
  escalas: EscalaVigente[]
}

interface HumandField {
  id?: string
  name: string
  value: unknown
}

interface HumandSegmentation {
  group: string
  item: string
}

interface Empleado {
  id: string
  legajo: string
  nombre: string
  apellido: string
  dni: string
  cuil?: string | null
  email?: string | null
  sector?: string | null
  cargo?: string | null
  turno?: string | null
  jerarquia?: string | null
  obraSocial?: string | null
  nroAfiliado?: string | null
  fechaIngreso: string
  fechaEgreso?: string | null
  fechaNacimiento?: string | null
  telefono?: string | null
  foto?: string | null
  diasVacaciones?: number | null
  activo: boolean
  categoria?: Categoria | null
  humandId?: string | null
  humandSyncedAt?: string | null
  humandFields?: HumandField[] | null
  humandSegmentations?: HumandSegmentation[] | null
  _count?: { liquidaciones: number; novedades: number }
}

interface EditForm {
  categoriaId: string
  cuil: string
  obraSocial: string
  nroAfiliado: string
  cargo: string
  turno: string
  sector: string
  jerarquia: string
  telefono: string
  fechaNacimiento: string
  diasVacaciones: string
  activo: boolean
}

interface Periodo {
  id: string
  anio: number
  mes: number
  fechaDesde: string
  fechaHasta: string
}

interface NovedadItem {
  id: string
  tipo: string
  descripcion: string | null
  cantidad: string | null
  importe: string | null
  origen: 'MANUAL' | 'HUMAND'
  periodo: { anio: number; mes: number; fechaDesde: string; fechaHasta: string }
}

type AsistenciaEstado = 'normal' | 'sin_fichaje' | 'feriado' | 'fin_semana'

interface AsistenciaRow {
  fecha: string
  checkIn: string | null
  checkOut: string | null
  horasMinutos: string | null
  estado: AsistenciaEstado
}

interface AsistenciaData {
  rows: AsistenciaRow[]
  diasFichados: number
  diasHabiles: number
  sinHumandId: boolean
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatCuil(raw: string): string {
  const d = raw.replace(/\D/g, '')
  if (d.length !== 11) return raw
  return `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}`
}

function formatDate(iso: string | null | undefined, withAge = false): string {
  if (!iso) return '—'
  const d = new Date(iso)
  const formatted = d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
  if (!withAge) return formatted
  const age = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24 * 365.25))
  return `${formatted} (${age} años)`
}

function formatSalary(raw: string | undefined): string {
  if (!raw) return '—'
  return Number(raw).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })
}

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']

function formatPeriodo(p: Pick<Periodo, 'anio' | 'mes'>): string {
  return `${MESES[(p.mes - 1) % 12]} ${p.anio}`
}

const TIPO_LABEL: Record<string, string> = {
  HORA_EXTRA_50: 'HE 50%',
  HORA_EXTRA_100: 'HE 100%',
  ADELANTO: 'Adelanto',
  EMBARGO: 'Embargo',
  SUSPENSION: 'Suspensión',
  AUSENCIA_INJUSTIFICADA: 'Ausencia injustif.',
  VACACIONES: 'Vacaciones',
  LICENCIA_MEDICA: 'Lic. médica',
  LICENCIA_ESPECIAL: 'Lic. especial',
  OTRO: 'Otro',
}

const ESTADO_CONFIG: Record<AsistenciaEstado, { label: string; badgeClass: string; rowClass: string }> = {
  normal:      { label: 'Normal',       badgeClass: 'badge-success',  rowClass: '' },
  sin_fichaje: { label: 'Sin fichaje',  badgeClass: 'badge-warning',  rowClass: 'bg-warning/5' },
  feriado:     { label: 'Feriado',      badgeClass: 'badge-ghost',    rowClass: 'opacity-50' },
  fin_semana:  { label: 'Fin de semana',badgeClass: 'badge-ghost',    rowClass: 'opacity-30' },
}

function Initials({ nombre, apellido }: { nombre: string; apellido: string }) {
  const letters = `${apellido[0] ?? ''}${nombre[0] ?? ''}`.toUpperCase()
  return (
    <div className="w-16 h-16 rounded-full bg-primary/20 text-primary flex items-center justify-center text-xl font-bold select-none">
      {letters}
    </div>
  )
}

// ── Componente principal ───────────────────────────────────────────────────────

export default function EmpleadoDetallePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [empleado, setEmpleado] = useState<Empleado | null>(null)
  const [categorias, setCategorias] = useState<{ id: string; codigo: string; nombre: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'datos' | 'novedades' | 'asistencia' | 'raw'>('datos')

  // Edit modal
  const [editOpen, setEditOpen] = useState(false)
  const [editForm, setEditForm] = useState<EditForm | null>(null)
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState('')

  // Períodos (shared entre tabs)
  const [periodos, setPeriodos] = useState<Periodo[]>([])

  // C1 — Novedades
  const [novedades, setNovedades] = useState<NovedadItem[]>([])
  const [novedadesLoading, setNovedadesLoading] = useState(false)
  const [novedadesPeriodoId, setNovedadesPeriodoId] = useState('')

  // C2 — Asistencia
  const [asistencia, setAsistencia] = useState<AsistenciaData | null>(null)
  const [asistenciaLoading, setAsistenciaLoading] = useState(false)
  const [asistenciaError, setAsistenciaError] = useState('')
  const [asistenciaPeriodoId, setAsistenciaPeriodoId] = useState('')

  const fetchEmpleado = async () => {
    setLoading(true)
    const res = await api.get<Empleado>(`/empleados/${id}`)
    setEmpleado(res.data)
    setLoading(false)
  }

  const fetchNovedades = async () => {
    if (!id) return
    setNovedadesLoading(true)
    const params = novedadesPeriodoId ? `?periodoId=${novedadesPeriodoId}` : ''
    const res = await api.get<NovedadItem[]>(`/empleados/${id}/novedades${params}`)
    setNovedades(res.data)
    setNovedadesLoading(false)
  }

  const fetchAsistencia = async () => {
    if (!id) return
    setAsistenciaLoading(true)
    setAsistenciaError('')
    try {
      const params = asistenciaPeriodoId ? `?periodoId=${asistenciaPeriodoId}` : ''
      const res = await api.get<AsistenciaData>(`/empleados/${id}/asistencia${params}`)
      setAsistencia(res.data)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message
      setAsistenciaError(msg ?? 'Error al obtener datos de asistencia')
    } finally {
      setAsistenciaLoading(false)
    }
  }

  useEffect(() => {
    fetchEmpleado()
    api.get<typeof categorias>('/categorias').then((r) => setCategorias(r.data))
    api.get<Periodo[]>('/periodos').then((r) => setPeriodos(r.data)).catch(() => {})
  }, [id])

  useEffect(() => {
    if (activeTab === 'novedades') fetchNovedades()
  }, [activeTab, novedadesPeriodoId])

  useEffect(() => {
    if (activeTab === 'asistencia') fetchAsistencia()
  }, [activeTab, asistenciaPeriodoId])

  const openEdit = () => {
    if (!empleado) return
    setEditForm({
      categoriaId:     empleado.categoria?.id ?? '',
      cuil:            empleado.cuil ? formatCuil(empleado.cuil) : '',
      obraSocial:      empleado.obraSocial ?? '',
      nroAfiliado:     empleado.nroAfiliado ?? '',
      cargo:           empleado.cargo ?? '',
      turno:           empleado.turno ?? '',
      sector:          empleado.sector ?? '',
      jerarquia:       empleado.jerarquia ?? '',
      telefono:        empleado.telefono ?? '',
      fechaNacimiento: empleado.fechaNacimiento ? empleado.fechaNacimiento.slice(0, 10) : '',
      diasVacaciones:  empleado.diasVacaciones != null ? String(empleado.diasVacaciones) : '',
      activo:          empleado.activo,
    })
    setEditError('')
    setEditOpen(true)
  }

  const saveEdit = async () => {
    if (!empleado || !editForm) return
    setEditSaving(true)
    setEditError('')
    try {
      const cuil = editForm.cuil.trim()
      if (cuil && !/^\d{2}-?\d{7,8}-?\d$/.test(cuil)) {
        setEditError('CUIL inválido. Formato: XX-XXXXXXXX-X')
        setEditSaving(false)
        return
      }
      await api.patch(`/empleados/${empleado.id}`, {
        categoriaId:     editForm.categoriaId || undefined,
        cuil:            cuil || undefined,
        obraSocial:      editForm.obraSocial || undefined,
        nroAfiliado:     editForm.nroAfiliado || undefined,
        cargo:           editForm.cargo || undefined,
        turno:           editForm.turno || undefined,
        sector:          editForm.sector || undefined,
        jerarquia:       editForm.jerarquia || undefined,
        telefono:        editForm.telefono || undefined,
        fechaNacimiento: editForm.fechaNacimiento || undefined,
        diasVacaciones:  editForm.diasVacaciones ? Number(editForm.diasVacaciones) : undefined,
        activo:          editForm.activo,
      })
      setEditOpen(false)
      fetchEmpleado()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message
      setEditError(msg ?? 'Error al guardar')
    } finally {
      setEditSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <span className="loading loading-spinner loading-md text-primary" />
      </div>
    )
  }

  if (!empleado) return null

  const escalaVigente = empleado.categoria?.escalas?.[0]

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/empleados')} className="btn btn-ghost btn-sm btn-circle">
            <ArrowLeft className="w-4 h-4" />
          </button>
          {empleado.foto ? (
            <img src={empleado.foto} alt="foto" className="w-16 h-16 rounded-full object-cover" />
          ) : (
            <Initials nombre={empleado.nombre} apellido={empleado.apellido} />
          )}
          <div>
            <h1 className="text-2xl font-bold text-base-content">
              {empleado.apellido}, {empleado.nombre}
            </h1>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="badge badge-ghost badge-sm font-mono">Leg. {empleado.legajo}</span>
              <span className={cn('badge badge-sm', empleado.activo ? 'badge-success' : 'badge-error')}>
                {empleado.activo ? 'Activo' : 'Inactivo'}
              </span>
              {!empleado.cuil && (
                <span className="badge badge-warning badge-sm">Sin CUIL</span>
              )}
              {!empleado.categoria && (
                <span className="badge badge-warning badge-sm">Sin categoría</span>
              )}
            </div>
          </div>
        </div>
        <button onClick={openEdit} className="btn btn-outline btn-sm gap-2">
          <Pencil className="w-3.5 h-3.5" />
          Editar
        </button>
      </div>

      {/* Stats rápidas */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="card bg-base-200 border border-base-300 p-4">
          <p className="text-xs text-base-content/40 uppercase tracking-wide">Categoría</p>
          <p className="text-lg font-bold mt-1">
            {empleado.categoria ? `[${empleado.categoria.codigo}] ${empleado.categoria.nombre}` : '—'}
          </p>
          {escalaVigente && (
            <p className="text-xs text-base-content/40 mt-0.5">{formatSalary(escalaVigente.salarioBasico)}</p>
          )}
        </div>
        <div className="card bg-base-200 border border-base-300 p-4">
          <p className="text-xs text-base-content/40 uppercase tracking-wide">Obra Social</p>
          <p className="text-lg font-bold mt-1">{empleado.obraSocial ?? '—'}</p>
          {empleado.nroAfiliado && (
            <p className="text-xs text-base-content/40 mt-0.5">Afil. {empleado.nroAfiliado}</p>
          )}
        </div>
        <div className="card bg-base-200 border border-base-300 p-4">
          <p className="text-xs text-base-content/40 uppercase tracking-wide">Liquidaciones</p>
          <p className="text-lg font-bold mt-1">{empleado._count?.liquidaciones ?? 0}</p>
        </div>
        <div className="card bg-base-200 border border-base-300 p-4">
          <p className="text-xs text-base-content/40 uppercase tracking-wide">Días vacaciones</p>
          <p className="text-lg font-bold mt-1">
            {empleado.diasVacaciones != null ? `${empleado.diasVacaciones} días` : '—'}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs tabs-border">
        <button
          className={cn('tab', activeTab === 'datos' && 'tab-active')}
          onClick={() => setActiveTab('datos')}
        >
          <User className="w-4 h-4 mr-1.5" /> Datos
        </button>
        <button
          className={cn('tab', activeTab === 'novedades' && 'tab-active')}
          onClick={() => setActiveTab('novedades')}
        >
          <ClipboardList className="w-4 h-4 mr-1.5" /> Novedades
          {empleado._count?.novedades ? (
            <span className="badge badge-sm badge-ghost ml-1.5">{empleado._count.novedades}</span>
          ) : null}
        </button>
        <button
          className={cn('tab', activeTab === 'asistencia' && 'tab-active')}
          onClick={() => setActiveTab('asistencia')}
        >
          <Clock className="w-4 h-4 mr-1.5" /> Asistencia
        </button>
        {(empleado.humandFields || empleado.humandSegmentations) && (
          <button
            className={cn('tab', activeTab === 'raw' && 'tab-active')}
            onClick={() => setActiveTab('raw')}
          >
            <Database className="w-4 h-4 mr-1.5" /> Humand raw
          </button>
        )}
      </div>

      {/* Tab: Datos */}
      {activeTab === 'datos' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Datos personales */}
          <div className="card bg-base-200 border border-base-300">
            <div className="card-body p-5">
              <h2 className="card-title text-sm text-base-content/60 uppercase tracking-wide mb-3 flex items-center gap-2">
                <User className="w-4 h-4" /> Datos personales
              </h2>
              <dl className="space-y-2.5">
                <Row label="Nombre completo" value={`${empleado.apellido}, ${empleado.nombre}`} />
                <Row label="DNI" value={empleado.dni} mono />
                <Row label="CUIL" value={empleado.cuil ? formatCuil(empleado.cuil) : null} mono warn="Sin CUIL" />
                <Row label="Fecha de nacimiento" value={formatDate(empleado.fechaNacimiento, true)} />
                <Row label="Email" value={empleado.email} />
                <Row label="Teléfono" value={empleado.telefono} />
              </dl>
            </div>
          </div>

          {/* Datos laborales */}
          <div className="card bg-base-200 border border-base-300">
            <div className="card-body p-5">
              <h2 className="card-title text-sm text-base-content/60 uppercase tracking-wide mb-3 flex items-center gap-2">
                <Briefcase className="w-4 h-4" /> Datos laborales
              </h2>
              <dl className="space-y-2.5">
                <Row label="Legajo" value={empleado.legajo} mono />
                <Row label="Sector" value={empleado.sector} />
                <Row label="Turno" value={empleado.turno} />
                <Row label="Cargo" value={empleado.cargo} />
                <Row label="Jerarquía" value={empleado.jerarquia} />
                <Row label="Categoría CCT" value={empleado.categoria ? `[${empleado.categoria.codigo}] ${empleado.categoria.nombre}` : null} warn="Sin categoría asignada" />
                {escalaVigente && (
                  <Row label="Salario básico vigente" value={formatSalary(escalaVigente.salarioBasico)} />
                )}
              </dl>
            </div>
          </div>

          {/* Fechas */}
          <div className="card bg-base-200 border border-base-300">
            <div className="card-body p-5">
              <h2 className="card-title text-sm text-base-content/60 uppercase tracking-wide mb-3 flex items-center gap-2">
                <Calendar className="w-4 h-4" /> Fechas
              </h2>
              <dl className="space-y-2.5">
                <Row label="Fecha de ingreso" value={formatDate(empleado.fechaIngreso)} />
                <Row label="Fecha de egreso" value={formatDate(empleado.fechaEgreso)} />
                {empleado.humandSyncedAt && (
                  <Row label="Último sync Humand" value={new Date(empleado.humandSyncedAt).toLocaleString('es-AR')} />
                )}
              </dl>
            </div>
          </div>

          {/* Cobertura social */}
          <div className="card bg-base-200 border border-base-300">
            <div className="card-body p-5">
              <h2 className="card-title text-sm text-base-content/60 uppercase tracking-wide mb-3">
                Cobertura social
              </h2>
              <dl className="space-y-2.5">
                <Row label="Obra social" value={empleado.obraSocial} warn="Sin obra social" />
                <Row label="Nro. afiliado" value={empleado.nroAfiliado} />
                <Row label="Días vacaciones" value={empleado.diasVacaciones != null ? `${empleado.diasVacaciones} días` : null} />
              </dl>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Novedades */}
      {activeTab === 'novedades' && (
        <div className="space-y-4">
          {/* Filtro por período */}
          <div className="flex items-center gap-3">
            <label className="text-sm text-base-content/60">Filtrar por período</label>
            <select
              className="select select-bordered select-sm w-56"
              value={novedadesPeriodoId}
              onChange={(e) => setNovedadesPeriodoId(e.target.value)}
            >
              <option value="">Todos los períodos</option>
              {periodos.map((p) => (
                <option key={p.id} value={p.id}>{formatPeriodo(p)}</option>
              ))}
            </select>
          </div>

          <div className="card bg-base-200 border border-base-300">
            <div className="card-body p-0">
              {novedadesLoading ? (
                <div className="flex justify-center py-10">
                  <span className="loading loading-spinner loading-md text-primary" />
                </div>
              ) : novedades.length === 0 ? (
                <p className="text-sm text-base-content/40 text-center py-10">
                  {novedadesPeriodoId ? 'No hay novedades para este período.' : 'No hay novedades registradas.'}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="table table-sm">
                    <thead>
                      <tr className="border-base-300">
                        <th className="text-base-content/50">Tipo</th>
                        <th className="text-base-content/50">Descripción</th>
                        <th className="text-base-content/50 text-right">Cantidad</th>
                        <th className="text-base-content/50 text-right">Importe</th>
                        <th className="text-base-content/50">Origen</th>
                        <th className="text-base-content/50">Período</th>
                      </tr>
                    </thead>
                    <tbody>
                      {novedades.map((n) => (
                        <tr key={n.id} className="border-base-300">
                          <td>
                            <span className="badge badge-ghost badge-sm font-mono whitespace-nowrap">
                              {TIPO_LABEL[n.tipo] ?? n.tipo}
                            </span>
                          </td>
                          <td className="text-sm text-base-content/70">{n.descripcion ?? '—'}</td>
                          <td className="text-right font-mono text-sm">
                            {n.cantidad != null ? Number(n.cantidad).toLocaleString('es-AR') : '—'}
                          </td>
                          <td className="text-right font-mono text-sm">
                            {n.importe != null
                              ? Number(n.importe).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })
                              : '—'}
                          </td>
                          <td>
                            <span className={cn('badge badge-sm', n.origen === 'HUMAND' ? 'badge-info' : 'badge-ghost')}>
                              {n.origen}
                            </span>
                          </td>
                          <td className="text-sm text-base-content/60 whitespace-nowrap">
                            {formatPeriodo(n.periodo)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Asistencia */}
      {activeTab === 'asistencia' && (
        <div className="space-y-4">
          {/* Selector de período */}
          <div className="flex items-center gap-3 flex-wrap">
            <label className="text-sm text-base-content/60">Período</label>
            <select
              className="select select-bordered select-sm w-56"
              value={asistenciaPeriodoId}
              onChange={(e) => setAsistenciaPeriodoId(e.target.value)}
            >
              <option value="">Últimos 30 días</option>
              {periodos.map((p) => (
                <option key={p.id} value={p.id}>{formatPeriodo(p)}</option>
              ))}
            </select>
            {asistencia && !asistencia.sinHumandId && (
              <span className="text-xs text-base-content/40 ml-auto">
                {asistencia.diasFichados} / {asistencia.diasHabiles} días hábiles fichados
              </span>
            )}
          </div>

          {asistenciaError && (
            <div className="alert alert-error text-sm">{asistenciaError}</div>
          )}

          {asistenciaLoading ? (
            <div className="flex justify-center py-10">
              <span className="loading loading-spinner loading-md text-primary" />
            </div>
          ) : asistencia?.sinHumandId ? (
            <div className="card bg-base-200 border border-base-300">
              <div className="card-body items-center py-10">
                <Clock className="w-10 h-10 text-base-content/20" />
                <p className="text-sm text-base-content/40 mt-2">
                  Este empleado no tiene ID de Humand asignado. La asistencia solo está disponible para empleados sincronizados.
                </p>
              </div>
            </div>
          ) : asistencia ? (
            <div className="card bg-base-200 border border-base-300">
              <div className="card-body p-0">
                {asistencia.rows.length === 0 ? (
                  <p className="text-sm text-base-content/40 text-center py-10">Sin datos de asistencia para este período.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="table table-sm">
                      <thead>
                        <tr className="border-base-300">
                          <th className="text-base-content/50">Fecha</th>
                          <th className="text-base-content/50">Check-in</th>
                          <th className="text-base-content/50">Check-out</th>
                          <th className="text-base-content/50">Horas trab.</th>
                          <th className="text-base-content/50">Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {asistencia.rows.map((row) => {
                          const cfg = ESTADO_CONFIG[row.estado]
                          return (
                            <tr key={row.fecha} className={cn('border-base-300', cfg.rowClass)}>
                              <td className="font-mono text-sm">
                                {new Date(row.fecha + 'T12:00:00').toLocaleDateString('es-AR', {
                                  weekday: 'short', day: '2-digit', month: '2-digit',
                                })}
                              </td>
                              <td className="font-mono text-sm">{row.checkIn ?? '—'}</td>
                              <td className="font-mono text-sm">{row.checkOut ?? '—'}</td>
                              <td className="text-sm">{row.horasMinutos ?? '—'}</td>
                              <td>
                                <span className={cn('badge badge-sm', cfg.badgeClass)}>
                                  {cfg.label}
                                </span>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Tab: Humand raw */}
      {activeTab === 'raw' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Fields */}
          <div className="card bg-base-200 border border-base-300">
            <div className="card-body p-5">
              <h2 className="card-title text-sm text-base-content/60 uppercase tracking-wide mb-3">
                Custom fields
              </h2>
              {empleado.humandFields && empleado.humandFields.length > 0 ? (
                <table className="table table-xs">
                  <thead>
                    <tr className="border-base-300">
                      <th className="text-base-content/50">Campo</th>
                      <th className="text-base-content/50">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {empleado.humandFields.map((f, i) => (
                      <tr key={i} className="border-base-300">
                        <td className="font-medium">{f.name}</td>
                        <td className="font-mono text-base-content/70">{String(f.value ?? '—')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="text-sm text-base-content/40">Sin fields registrados.</p>
              )}
            </div>
          </div>

          {/* Segmentations */}
          <div className="card bg-base-200 border border-base-300">
            <div className="card-body p-5">
              <h2 className="card-title text-sm text-base-content/60 uppercase tracking-wide mb-3">
                Segmentaciones
              </h2>
              {empleado.humandSegmentations && empleado.humandSegmentations.length > 0 ? (
                <table className="table table-xs">
                  <thead>
                    <tr className="border-base-300">
                      <th className="text-base-content/50">Grupo</th>
                      <th className="text-base-content/50">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {empleado.humandSegmentations.map((s, i) => (
                      <tr key={i} className="border-base-300">
                        <td className="font-medium">{s.group}</td>
                        <td className="text-base-content/70">{s.item}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="text-sm text-base-content/40">Sin segmentaciones registradas.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal edición */}
      {editOpen && editForm && (
        <dialog className="modal modal-open">
          <div className="modal-box max-w-2xl">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="font-bold text-lg">Editar empleado</h3>
                <p className="text-xs text-base-content/50 mt-0.5">
                  {empleado.apellido}, {empleado.nombre} · Leg. {empleado.legajo}
                </p>
              </div>
              <button onClick={() => setEditOpen(false)} className="btn btn-ghost btn-sm btn-circle">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="form-control col-span-2">
                <div className="label"><span className="label-text text-sm">Categoría CCT</span></div>
                <select
                  className="select select-bordered select-sm"
                  value={editForm.categoriaId}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, categoriaId: e.target.value }))}
                >
                  <option value="">— Sin categoría asignada —</option>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>[{c.codigo}] {c.nombre}</option>
                  ))}
                </select>
              </label>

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

              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Cargo / Puesto</span></div>
                <input
                  type="text"
                  className="input input-bordered input-sm"
                  value={editForm.cargo}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, cargo: e.target.value }))}
                  maxLength={100}
                />
              </label>

              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Turno</span></div>
                <input
                  type="text"
                  className="input input-bordered input-sm"
                  value={editForm.turno}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, turno: e.target.value }))}
                  maxLength={50}
                />
              </label>

              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Sector</span></div>
                <input
                  type="text"
                  className="input input-bordered input-sm"
                  value={editForm.sector}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, sector: e.target.value }))}
                  maxLength={100}
                />
              </label>

              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Jerarquía</span></div>
                <input
                  type="text"
                  className="input input-bordered input-sm"
                  value={editForm.jerarquia}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, jerarquia: e.target.value }))}
                  maxLength={100}
                />
              </label>

              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Teléfono</span></div>
                <input
                  type="text"
                  className="input input-bordered input-sm"
                  value={editForm.telefono}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, telefono: e.target.value }))}
                  maxLength={30}
                />
              </label>

              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Fecha de nacimiento</span></div>
                <input
                  type="date"
                  className="input input-bordered input-sm"
                  value={editForm.fechaNacimiento}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, fechaNacimiento: e.target.value }))}
                />
              </label>

              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Días de vacaciones</span></div>
                <input
                  type="number"
                  className="input input-bordered input-sm"
                  value={editForm.diasVacaciones}
                  onChange={(e) => setEditForm((f) => f && ({ ...f, diasVacaciones: e.target.value }))}
                  min={0}
                  max={99}
                />
              </label>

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

            {editError && <p className="text-error text-sm mt-3">{editError}</p>}

            <div className="modal-action">
              <button onClick={() => setEditOpen(false)} className="btn btn-ghost btn-sm">Cancelar</button>
              <button onClick={saveEdit} disabled={editSaving} className="btn btn-primary btn-sm">
                {editSaving ? <span className="loading loading-spinner loading-xs" /> : 'Guardar cambios'}
              </button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={() => setEditOpen(false)} />
        </dialog>
      )}
    </div>
  )
}

// ── Componente auxiliar ────────────────────────────────────────────────────────

function Row({
  label,
  value,
  mono = false,
  warn,
}: {
  label: string
  value: string | null | undefined
  mono?: boolean
  warn?: string
}) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <dt className="text-base-content/50 shrink-0">{label}</dt>
      <dd className={cn('text-right', mono && 'font-mono', !value && 'text-base-content/30')}>
        {value ?? (warn ? <span className="text-warning/70 text-xs">{warn}</span> : '—')}
      </dd>
    </div>
  )
}
