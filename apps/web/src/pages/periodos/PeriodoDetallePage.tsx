import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Calculator, RefreshCw, Lock, Plus, Trash2,
  CloudDownload, ChevronDown, ChevronUp, AlertTriangle, FileDown, FileText,
  BookOpen, ShieldCheck, X,
} from 'lucide-react'
import { api } from '@/lib/api'

// ── Tipos ─────────────────────────────────────────────────────────────────────

interface Periodo {
  id: string
  anio: number
  mes: number
  tipo: 'MENSUAL' | 'SAC_JUNIO' | 'SAC_DICIEMBRE'
  estado: 'BORRADOR' | 'EN_PROCESO' | 'CERRADO' | 'EXPORTADO'
  fechaDesde: string
  fechaHasta: string
  novedadesHumandSyncedAt: string | null
  liquidaciones: Liquidacion[]
  _count: { novedades: number }
}

interface Liquidacion {
  id: string
  empleadoId: string
  estado: 'BORRADOR' | 'CALCULADO' | 'CERRADO'
  totalHaberes: string
  totalDeducciones: string
  totalContribPatronal: string
  neto: string
  calculadoEn: string | null
  empleado: {
    id: string
    nombre: string
    apellido: string
    legajo: string
    categoria: { nombre: string } | null
  }
  items: LiquidacionItem[]
  recibo: { generadoEn: string } | null
}

interface LiquidacionItem {
  id: string
  codigo: string
  descripcion: string
  tipo: 'HABER' | 'DEDUCCION' | 'INFORMATIVO'
  cantidad: string | null
  importe: string
  orden: number
}

interface Novedad {
  id: string
  empleadoId: string
  tipo: string
  descripcion: string | null
  cantidad: string | null
  importe: string | null
  origen: 'MANUAL' | 'HUMAND'
  empleado: { nombre: string; apellido: string; legajo: string }
}

interface Empleado {
  id: string
  nombre: string
  apellido: string
  legajo: string
}

interface ValidacionCuil {
  total: number
  validos: number
  sinCuil: number
  invalidos: number
  detalles: Array<{
    empleadoId: string
    legajo: string
    nombre: string
    cuil: string | null
    valido: boolean
    motivo: string | null
  }>
}

// ── Constantes ─────────────────────────────────────────────────────────────────

const MESES = [
  '', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

const TIPO_NOVEDAD_LABELS: Record<string, string> = {
  HORA_EXTRA_50: 'HE 50%',
  HORA_EXTRA_100: 'HE 100%',
  ADELANTO: 'Adelanto',
  EMBARGO: 'Embargo',
  SUSPENSION: 'Suspensión',
  AUSENCIA_INJUSTIFICADA: 'Falta injust.',
  VACACIONES: 'Vacaciones',
  LICENCIA_MEDICA: 'Lic. médica',
  LICENCIA_ESPECIAL: 'Lic. especial',
  OTRO: 'Otro',
}

const TIPO_NOVEDAD_OPTIONS = Object.entries(TIPO_NOVEDAD_LABELS)
const TIPOS_CON_CANTIDAD = ['HORA_EXTRA_50', 'HORA_EXTRA_100', 'AUSENCIA_INJUSTIFICADA', 'VACACIONES', 'LICENCIA_MEDICA', 'LICENCIA_ESPECIAL', 'SUSPENSION']
const TIPOS_CON_IMPORTE = ['ADELANTO', 'EMBARGO']

const fmt = (val: string | number) =>
  Number(val).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// ── Componente principal ────────────────────────────────────────────────────────

export default function PeriodoDetallePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [periodo, setPeriodo] = useState<Periodo | null>(null)
  const [novedades, setNovedades] = useState<Novedad[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'liquidaciones' | 'novedades'>('liquidaciones')

  const [calculando, setCalculando] = useState(false)
  const [calcResult, setCalcResult] = useState<{ ok: number; errors: number; total: number } | null>(null)
  const [recalcLoading, setRecalcLoading] = useState<string | null>(null)
  const [cerrandoPeriodo, setCerrandoPeriodo] = useState(false)
  const [syncingHumand, setSyncingHumand] = useState(false)
  const [generandoRecibos, setGenerandoRecibos] = useState(false)
  const [reciboLoading, setReciboLoading] = useState<string | null>(null)
  const [descargandoF931, setDescargandoF931] = useState(false)
  const [descargandoLsd, setDescargandoLsd] = useState(false)
  const [validandoCuiles, setValidandoCuiles] = useState(false)
  const [resultValidacion, setResultValidacion] = useState<ValidacionCuil | null>(null)

  const [expandedLiq, setExpandedLiq] = useState<string | null>(null)

  // Modal novedad
  const [showModalNovedad, setShowModalNovedad] = useState(false)
  const [empleados, setEmpleados] = useState<Empleado[]>([])
  const [formEmpId, setFormEmpId] = useState('')
  const [formTipo, setFormTipo] = useState('HORA_EXTRA_50')
  const [formDesc, setFormDesc] = useState('')
  const [formCantidad, setFormCantidad] = useState('')
  const [formImporte, setFormImporte] = useState('')
  const [savingNov, setSavingNov] = useState(false)
  const [novError, setNovError] = useState<string | null>(null)

  useEffect(() => { loadPeriodo(); loadNovedades() }, [id])

  async function loadPeriodo() {
    setLoading(true)
    try {
      const { data } = await api.get<Periodo>(`/periodos/${id}`)
      setPeriodo(data)
    } finally {
      setLoading(false)
    }
  }

  async function loadNovedades() {
    const { data } = await api.get<Novedad[]>(`/periodos/${id}/novedades`)
    setNovedades(data)
  }

  async function calcularTodo() {
    setCalculando(true)
    setCalcResult(null)
    try {
      const { data } = await api.post(`/periodos/${id}/calcular`)
      setCalcResult(data)
      loadPeriodo()
    } finally {
      setCalculando(false)
    }
  }

  async function recalcularEmpleado(empleadoId: string) {
    setRecalcLoading(empleadoId)
    try {
      await api.post(`/periodos/${id}/calcular/${empleadoId}`)
      loadPeriodo()
    } finally {
      setRecalcLoading(null)
    }
  }

  async function cerrar() {
    if (!confirm('¿Cerrar el período? No se podrán hacer cambios después.')) return
    setCerrandoPeriodo(true)
    try {
      await api.post(`/periodos/${id}/cerrar`)
      loadPeriodo()
    } finally {
      setCerrandoPeriodo(false)
    }
  }

  async function syncHumand() {
    setSyncingHumand(true)
    try {
      const { data } = await api.post(`/periodos/${id}/novedades/sync-humand`)
      alert(`Sync Humand: ${data.creadas} novedades importadas, ${data.omitidas} omitidas`)
      loadNovedades()
      loadPeriodo()
    } catch (err: any) {
      alert(err.response?.data?.message ?? 'Error al sincronizar con Humand')
    } finally {
      setSyncingHumand(false)
    }
  }

  async function generarTodosRecibos() {
    setGenerandoRecibos(true)
    try {
      const { data } = await api.post(`/periodos/${id}/recibos/generar`)
      alert(`Recibos generados: ${data.generados}${data.errores > 0 ? `, ${data.errores} con errores` : ''}`)
      loadPeriodo()
    } catch (err: any) {
      alert(err.response?.data?.message ?? 'Error al generar recibos')
    } finally {
      setGenerandoRecibos(false)
    }
  }

  async function downloadRecibo(empleadoId: string, legajo: string) {
    setReciboLoading(empleadoId)
    try {
      const response = await api.get(`/periodos/${id}/liquidaciones/${empleadoId}/recibo`, {
        responseType: 'blob',
      })
      const url = URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `recibo-${legajo}-${periodo?.mes}-${periodo?.anio}.pdf`
      a.click()
      URL.revokeObjectURL(url)
      loadPeriodo()
    } catch (err: any) {
      alert(err.response?.data?.message ?? 'Error al descargar recibo')
    } finally {
      setReciboLoading(null)
    }
  }

  async function descargarF931() {
    setDescargandoF931(true)
    try {
      const response = await api.get(`/periodos/${id}/f931`, { responseType: 'blob' })
      const disposition = response.headers['content-disposition'] as string | undefined
      const nombre = disposition?.match(/filename="(.+?)"/)?.[1] ?? `F931_${id}.txt`
      const url = URL.createObjectURL(new Blob([response.data], { type: 'text/plain' }))
      const a = document.createElement('a')
      a.href = url
      a.download = nombre
      a.click()
      URL.revokeObjectURL(url)
    } catch (err: any) {
      alert(err.response?.data?.message ?? 'Error al generar F.931')
    } finally {
      setDescargandoF931(false)
    }
  }

  async function descargarLsd() {
    setDescargandoLsd(true)
    try {
      const response = await api.get(`/periodos/${id}/lsd`, { responseType: 'blob' })
      const disposition = response.headers['content-disposition'] as string | undefined
      const nombre = disposition?.match(/filename="(.+?)"/)?.[1] ?? `LSD_${id}.txt`
      const url = URL.createObjectURL(new Blob([response.data], { type: 'text/plain' }))
      const a = document.createElement('a')
      a.href = url
      a.download = nombre
      a.click()
      URL.revokeObjectURL(url)
    } catch (err: any) {
      alert(err.response?.data?.message ?? 'Error al generar LSD')
    } finally {
      setDescargandoLsd(false)
    }
  }

  async function validarCuiles() {
    setValidandoCuiles(true)
    try {
      const { data } = await api.get<ValidacionCuil>(`/periodos/${id}/validar-cuiles`)
      setResultValidacion(data)
    } catch (err: any) {
      alert(err.response?.data?.message ?? 'Error al validar CUILes')
    } finally {
      setValidandoCuiles(false)
    }
  }

  async function openModalNovedad() {
    if (!empleados.length) {
      const { data } = await api.get<Empleado[]>('/empleados?activo=true&limit=300')
      setEmpleados(data)
    }
    setFormEmpId('')
    setFormTipo('HORA_EXTRA_50')
    setFormDesc('')
    setFormCantidad('')
    setFormImporte('')
    setNovError(null)
    setShowModalNovedad(true)
  }

  async function createNovedad() {
    setSavingNov(true)
    setNovError(null)
    try {
      await api.post(`/periodos/${id}/novedades`, {
        empleadoId: formEmpId,
        tipo: formTipo,
        descripcion: formDesc || undefined,
        cantidad: formCantidad ? Number(formCantidad) : undefined,
        importe: formImporte ? Number(formImporte) : undefined,
      })
      setShowModalNovedad(false)
      loadNovedades()
    } catch (err: any) {
      setNovError(err.response?.data?.message ?? 'Error al guardar')
    } finally {
      setSavingNov(false)
    }
  }

  async function deleteNovedad(novedadId: string) {
    if (!confirm('¿Eliminar esta novedad?')) return
    await api.delete(`/periodos/${id}/novedades/${novedadId}`)
    loadNovedades()
  }

  if (loading || !periodo) {
    return (
      <div className="flex justify-center py-20">
        <span className="loading loading-spinner loading-md text-primary" />
      </div>
    )
  }

  const cerrado = periodo.estado === 'CERRADO'
  const totalNomina = periodo.liquidaciones.reduce((acc, l) => acc + Number(l.neto), 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <button className="btn btn-ghost btn-sm btn-circle mt-0.5" onClick={() => navigate('/periodos')}>
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-base-content">
              {MESES[periodo.mes]} {periodo.anio}
            </h1>
            <span className={`badge badge-sm ${cerrado ? 'badge-success' : periodo.estado === 'EN_PROCESO' ? 'badge-warning' : 'badge-ghost'}`}>
              {cerrado && <Lock className="w-2.5 h-2.5 mr-1" />}
              {periodo.estado}
            </span>
            {periodo.tipo !== 'MENSUAL' && (
              <span className="badge badge-sm badge-primary badge-outline">
                {periodo.tipo === 'SAC_JUNIO' ? 'SAC Junio' : 'SAC Diciembre'}
              </span>
            )}
          </div>
          <p className="text-sm text-base-content/50 mt-0.5">
            {periodo.fechaDesde.slice(0, 10)} → {periodo.fechaHasta.slice(0, 10)}
          </p>
        </div>

        {/* Acciones */}
        <div className="flex gap-2 flex-wrap justify-end">
          {!cerrado && (
            <>
              <button
                className="btn btn-sm btn-outline gap-2"
                onClick={syncHumand}
                disabled={syncingHumand}
              >
                {syncingHumand
                  ? <span className="loading loading-spinner loading-xs" />
                  : <CloudDownload className="w-4 h-4" />}
                Sync Humand
              </button>
              <button
                className="btn btn-sm btn-primary gap-2"
                onClick={calcularTodo}
                disabled={calculando}
              >
                {calculando
                  ? <span className="loading loading-spinner loading-xs" />
                  : <Calculator className="w-4 h-4" />}
                Calcular todo
              </button>
              {periodo.liquidaciones.length > 0 && (
                <button
                  className="btn btn-sm btn-error btn-outline gap-2"
                  onClick={cerrar}
                  disabled={cerrandoPeriodo}
                >
                  {cerrandoPeriodo
                    ? <span className="loading loading-spinner loading-xs" />
                    : <Lock className="w-4 h-4" />}
                  Cerrar período
                </button>
              )}
            </>
          )}
          {periodo.liquidaciones.some((l) => l.estado === 'CALCULADO') && (
            <>
              <button
                className="btn btn-sm btn-outline gap-2"
                onClick={generarTodosRecibos}
                disabled={generandoRecibos}
              >
                {generandoRecibos
                  ? <span className="loading loading-spinner loading-xs" />
                  : <FileDown className="w-4 h-4" />}
                Generar recibos
              </button>
              <button
                className="btn btn-sm btn-outline gap-2"
                onClick={descargarF931}
                disabled={descargandoF931}
                title="Exportar F.931 para SiAp/SICOSS"
              >
                {descargandoF931
                  ? <span className="loading loading-spinner loading-xs" />
                  : <FileText className="w-4 h-4" />}
                F.931
              </button>
              <button
                className="btn btn-sm btn-outline gap-2"
                onClick={descargarLsd}
                disabled={descargandoLsd}
                title="Exportar Libro de Sueldos Digital (RG 3781)"
              >
                {descargandoLsd
                  ? <span className="loading loading-spinner loading-xs" />
                  : <BookOpen className="w-4 h-4" />}
                LSD
              </button>
              <button
                className="btn btn-sm btn-outline gap-2"
                onClick={validarCuiles}
                disabled={validandoCuiles}
                title="Validar dígito verificador de CUILes"
              >
                {validandoCuiles
                  ? <span className="loading loading-spinner loading-xs" />
                  : <ShieldCheck className="w-4 h-4" />}
                Validar CUILes
              </button>
            </>
          )}
        </div>
      </div>

      {/* Resultado del cálculo */}
      {calcResult && (
        <div className={`alert ${calcResult.errors > 0 ? 'alert-warning' : 'alert-success'} py-3`}>
          <AlertTriangle className="w-4 h-4" />
          <span className="text-sm">
            Cálculo completado: <strong>{calcResult.ok}</strong> liquidaciones procesadas
            {calcResult.errors > 0 && `, ${calcResult.errors} con errores`}
          </span>
        </div>
      )}

      {/* Stats rápidas */}
      {periodo.liquidaciones.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Empleados', value: String(periodo.liquidaciones.length) },
            { label: 'Total haberes', value: `$${fmt(periodo.liquidaciones.reduce((a, l) => a + Number(l.totalHaberes), 0))}` },
            { label: 'Total deducciones', value: `$${fmt(periodo.liquidaciones.reduce((a, l) => a + Number(l.totalDeducciones), 0))}` },
            { label: 'Neto a pagar', value: `$${fmt(totalNomina)}` },
          ].map((stat) => (
            <div key={stat.label} className="card bg-base-200 border border-base-300 p-4">
              <p className="text-xs text-base-content/50">{stat.label}</p>
              <p className="text-lg font-bold text-base-content mt-0.5">{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="tabs tabs-boxed bg-base-200 w-fit">
        <button
          className={`tab tab-sm ${tab === 'liquidaciones' ? 'tab-active' : ''}`}
          onClick={() => setTab('liquidaciones')}
        >
          Liquidaciones
          {periodo.liquidaciones.length > 0 && (
            <span className="ml-2 badge badge-xs badge-neutral">{periodo.liquidaciones.length}</span>
          )}
        </button>
        <button
          className={`tab tab-sm ${tab === 'novedades' ? 'tab-active' : ''}`}
          onClick={() => setTab('novedades')}
        >
          Novedades
          {novedades.length > 0 && (
            <span className="ml-2 badge badge-xs badge-neutral">{novedades.length}</span>
          )}
        </button>
      </div>

      {/* ── Tab Liquidaciones ─────────────────────────────────────────────────── */}
      {tab === 'liquidaciones' && (
        <div className="card bg-base-200 border border-base-300 overflow-hidden">
          {periodo.liquidaciones.length === 0 ? (
            <div className="card-body items-center text-center py-12">
              <Calculator className="w-10 h-10 text-base-content/20 mb-2" />
              <p className="text-base-content/50 text-sm">
                Sin liquidaciones. Usá "Calcular todo" para procesar el período.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr className="text-base-content/50 text-xs uppercase tracking-wide">
                    <th>Empleado</th>
                    <th>Categoría</th>
                    <th className="text-right">Haberes</th>
                    <th className="text-right">Deducciones</th>
                    <th className="text-right">Neto</th>
                    <th>Estado</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {periodo.liquidaciones.map((liq) => (
                    <>
                      <tr
                        key={liq.id}
                        className="hover:bg-base-300/50 cursor-pointer transition-colors"
                        onClick={() => setExpandedLiq(expandedLiq === liq.id ? null : liq.id)}
                      >
                        <td>
                          <div>
                            <p className="font-medium text-sm">
                              {liq.empleado.apellido}, {liq.empleado.nombre}
                            </p>
                            <p className="text-xs text-base-content/40">#{liq.empleado.legajo}</p>
                          </div>
                        </td>
                        <td className="text-sm text-base-content/70">
                          {liq.empleado.categoria?.nombre ?? <span className="text-warning text-xs">Sin cat.</span>}
                        </td>
                        <td className="text-right font-mono text-sm">${fmt(liq.totalHaberes)}</td>
                        <td className="text-right font-mono text-sm text-error">−${fmt(liq.totalDeducciones)}</td>
                        <td className="text-right font-mono text-sm font-bold text-success">${fmt(liq.neto)}</td>
                        <td>
                          <span className={`badge badge-xs ${liq.estado === 'CALCULADO' ? 'badge-success' : liq.estado === 'CERRADO' ? 'badge-neutral' : 'badge-ghost'}`}>
                            {liq.estado}
                          </span>
                        </td>
                        <td className="flex items-center gap-1">
                          {!cerrado && (
                            <button
                              className="btn btn-ghost btn-xs"
                              title="Recalcular"
                              onClick={(e) => { e.stopPropagation(); recalcularEmpleado(liq.empleado.id) }}
                              disabled={recalcLoading === liq.empleado.id}
                            >
                              {recalcLoading === liq.empleado.id
                                ? <span className="loading loading-spinner loading-xs" />
                                : <RefreshCw className="w-3.5 h-3.5" />}
                            </button>
                          )}
                          {liq.estado === 'CALCULADO' && (
                            <button
                              className={`btn btn-ghost btn-xs ${liq.recibo ? 'text-success' : 'text-base-content/40'}`}
                              title={liq.recibo ? 'Descargar recibo (ya generado)' : 'Generar y descargar recibo'}
                              onClick={(e) => { e.stopPropagation(); downloadRecibo(liq.empleado.id, liq.empleado.legajo) }}
                              disabled={reciboLoading === liq.empleado.id}
                            >
                              {reciboLoading === liq.empleado.id
                                ? <span className="loading loading-spinner loading-xs" />
                                : <FileDown className="w-3.5 h-3.5" />}
                            </button>
                          )}
                          {expandedLiq === liq.id
                            ? <ChevronUp className="w-3.5 h-3.5 text-base-content/30" />
                            : <ChevronDown className="w-3.5 h-3.5 text-base-content/30" />}
                        </td>
                      </tr>

                      {/* Detalle expandido */}
                      {expandedLiq === liq.id && (
                        <tr key={`${liq.id}-detail`}>
                          <td colSpan={7} className="p-0">
                            <div className="bg-base-300/40 border-t border-base-300 px-6 py-3">
                              <table className="table table-xs w-full max-w-xl">
                                <thead>
                                  <tr className="text-base-content/40">
                                    <th>Cód.</th>
                                    <th>Concepto</th>
                                    <th className="text-right">Importe</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {liq.items.map((item) => (
                                    <tr key={item.id} className={item.tipo === 'INFORMATIVO' ? 'opacity-50' : ''}>
                                      <td className="font-mono text-xs text-base-content/50">{item.codigo}</td>
                                      <td className="text-xs">
                                        {item.tipo === 'DEDUCCION' && <span className="text-error mr-1">−</span>}
                                        {item.descripcion}
                                        {item.tipo === 'INFORMATIVO' && <span className="text-base-content/40 ml-1">(info)</span>}
                                      </td>
                                      <td className={`text-right font-mono text-xs ${item.tipo === 'DEDUCCION' ? 'text-error' : item.tipo === 'INFORMATIVO' ? 'text-base-content/40' : ''}`}>
                                        ${fmt(item.importe)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                                <tfoot>
                                  <tr className="font-bold border-t border-base-300">
                                    <td colSpan={2} className="text-xs">Neto a cobrar</td>
                                    <td className="text-right font-mono text-sm text-success">${fmt(liq.neto)}</td>
                                  </tr>
                                </tfoot>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Tab Novedades ─────────────────────────────────────────────────────── */}
      {tab === 'novedades' && (
        <div className="space-y-3">
          {!cerrado && (
            <div className="flex gap-2 justify-end">
              <button className="btn btn-sm btn-outline gap-2" onClick={openModalNovedad}>
                <Plus className="w-4 h-4" />
                Agregar novedad
              </button>
            </div>
          )}

          <div className="card bg-base-200 border border-base-300 overflow-hidden">
            {novedades.length === 0 ? (
              <div className="card-body items-center text-center py-10">
                <p className="text-base-content/50 text-sm">No hay novedades para este período</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table table-sm">
                  <thead>
                    <tr className="text-base-content/50 text-xs uppercase tracking-wide">
                      <th>Empleado</th>
                      <th>Tipo</th>
                      <th>Descripción</th>
                      <th className="text-right">Cantidad</th>
                      <th className="text-right">Importe</th>
                      <th>Origen</th>
                      {!cerrado && <th />}
                    </tr>
                  </thead>
                  <tbody>
                    {novedades.map((nov) => (
                      <tr key={nov.id} className="hover:bg-base-300/30">
                        <td className="text-sm">
                          {nov.empleado.apellido}, {nov.empleado.nombre}
                          <span className="text-base-content/40 ml-1 text-xs">#{nov.empleado.legajo}</span>
                        </td>
                        <td>
                          <span className="badge badge-xs badge-outline">
                            {TIPO_NOVEDAD_LABELS[nov.tipo] ?? nov.tipo}
                          </span>
                        </td>
                        <td className="text-xs text-base-content/60">{nov.descripcion ?? '—'}</td>
                        <td className="text-right font-mono text-sm">
                          {nov.cantidad ? Number(nov.cantidad).toFixed(2) : '—'}
                        </td>
                        <td className="text-right font-mono text-sm">
                          {nov.importe ? `$${fmt(nov.importe)}` : '—'}
                        </td>
                        <td>
                          <span className={`badge badge-xs ${nov.origen === 'HUMAND' ? 'badge-info badge-outline' : 'badge-ghost'}`}>
                            {nov.origen}
                          </span>
                        </td>
                        {!cerrado && (
                          <td>
                            <button
                              className="btn btn-ghost btn-xs text-error"
                              onClick={() => deleteNovedad(nov.id)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Modal validación CUILes ──────────────────────────────────────────── */}
      {resultValidacion && (
        <div className="modal modal-open">
          <div className="modal-box max-w-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                Validación de CUILes
              </h3>
              <button className="btn btn-ghost btn-xs btn-circle" onClick={() => setResultValidacion(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Resumen */}
            <div className="grid grid-cols-4 gap-3 mb-4">
              {[
                { label: 'Total', value: resultValidacion.total, cls: 'badge-neutral' },
                { label: 'Válidos', value: resultValidacion.validos, cls: 'badge-success' },
                { label: 'Sin CUIL', value: resultValidacion.sinCuil, cls: 'badge-warning' },
                { label: 'Inválidos', value: resultValidacion.invalidos, cls: 'badge-error' },
              ].map((s) => (
                <div key={s.label} className="card bg-base-200 p-3 text-center">
                  <p className="text-xs text-base-content/50">{s.label}</p>
                  <span className={`badge ${s.cls} badge-sm mt-1`}>{s.value}</span>
                </div>
              ))}
            </div>

            {resultValidacion.invalidos === 0 ? (
              <div className="alert alert-success py-2 text-sm">
                <ShieldCheck className="w-4 h-4" />
                Todos los CUILes son válidos.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="table table-xs">
                  <thead>
                    <tr className="text-base-content/50 text-xs uppercase">
                      <th>Legajo</th>
                      <th>Empleado</th>
                      <th>CUIL</th>
                      <th>Problema</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resultValidacion.detalles
                      .filter((d) => !d.valido)
                      .map((d) => (
                        <tr key={d.empleadoId} className="hover:bg-base-300/30">
                          <td className="font-mono text-xs">#{d.legajo}</td>
                          <td className="text-sm">{d.nombre}</td>
                          <td className="font-mono text-xs">{d.cuil ?? <span className="text-warning">—</span>}</td>
                          <td className="text-xs text-error">{d.motivo}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="modal-action">
              <button className="btn btn-sm btn-ghost" onClick={() => setResultValidacion(null)}>
                Cerrar
              </button>
            </div>
          </div>
          <div className="modal-backdrop bg-black/40" onClick={() => setResultValidacion(null)} />
        </div>
      )}

      {/* ── Modal agregar novedad ─────────────────────────────────────────────── */}
      {showModalNovedad && (
        <div className="modal modal-open">
          <div className="modal-box max-w-md">
            <h3 className="font-bold text-lg mb-4">Agregar novedad</h3>
            <div className="space-y-3">
              <div className="form-control">
                <label className="label"><span className="label-text text-xs">Empleado</span></label>
                <select
                  className="select select-bordered select-sm"
                  value={formEmpId}
                  onChange={(e) => setFormEmpId(e.target.value)}
                >
                  <option value="">— Seleccionar empleado —</option>
                  {empleados.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.apellido}, {e.nombre} (#{e.legajo})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-control">
                <label className="label"><span className="label-text text-xs">Tipo</span></label>
                <select
                  className="select select-bordered select-sm"
                  value={formTipo}
                  onChange={(e) => { setFormTipo(e.target.value); setFormCantidad(''); setFormImporte('') }}
                >
                  {TIPO_NOVEDAD_OPTIONS.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>

              <div className="form-control">
                <label className="label"><span className="label-text text-xs">Descripción (opcional)</span></label>
                <input
                  type="text"
                  className="input input-bordered input-sm"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Descripción adicional"
                />
              </div>

              {TIPOS_CON_CANTIDAD.includes(formTipo) && (
                <div className="form-control">
                  <label className="label">
                    <span className="label-text text-xs">
                      {formTipo.startsWith('HORA_EXTRA') ? 'Horas' : 'Días'}
                    </span>
                  </label>
                  <input
                    type="number"
                    className="input input-bordered input-sm"
                    value={formCantidad}
                    min={0}
                    step="0.5"
                    onChange={(e) => setFormCantidad(e.target.value)}
                    placeholder="0"
                  />
                </div>
              )}

              {TIPOS_CON_IMPORTE.includes(formTipo) && (
                <div className="form-control">
                  <label className="label"><span className="label-text text-xs">Importe ($)</span></label>
                  <input
                    type="number"
                    className="input input-bordered input-sm"
                    value={formImporte}
                    min={0}
                    step="0.01"
                    onChange={(e) => setFormImporte(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
              )}

              {novError && (
                <div className="alert alert-error py-2 text-xs">{novError}</div>
              )}
            </div>

            <div className="modal-action">
              <button className="btn btn-ghost btn-sm" onClick={() => setShowModalNovedad(false)}>
                Cancelar
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={createNovedad}
                disabled={savingNov || !formEmpId}
              >
                {savingNov && <span className="loading loading-spinner loading-xs" />}
                Guardar
              </button>
            </div>
          </div>
          <div className="modal-backdrop bg-black/40" onClick={() => setShowModalNovedad(false)} />
        </div>
      )}
    </div>
  )
}
