import { useEffect, useState } from 'react'
import {
  BarChart3, TrendingUp, Users, FileDown, FileSpreadsheet,
  Building2, ChevronDown, RefreshCw,
} from 'lucide-react'
import { api } from '@/lib/api'

// ── Tipos ─────────────────────────────────────────────────────────────────────

interface PeriodoBasico {
  id: string
  anio: number
  mes: number
  tipo: string
  estado: string
}

interface CostoLaboral {
  periodo: PeriodoBasico
  resumen: {
    empleados: number
    totalHaberes: number
    totalDeducciones: number
    totalContribPatronal: number
    totalNeto: number
    costoTotal: number
  }
  porCategoria: Array<{
    nombre: string
    empleados: number
    haberes: number
    neto: number
    costoTotal: number
  }>
  porConcepto: Array<{
    codigo: string
    descripcion: string
    tipo: string
    total: number
  }>
}

interface ComparativoItem {
  id: string
  anio: number
  mes: number
  tipo: string
  estado: string
  empleados: number
  totalHaberes: number
  totalDeducciones: number
  totalContribPatronal: number
  totalNeto: number
  costoTotal: number
}

interface ObraSocialData {
  periodo: { id: string; anio: number; mes: number }
  porObraSocial: Array<{
    nombre: string
    empleados: number
    aporteEmpleado: number
    contribucionPatronal: number
    total: number
  }>
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const MESES = [
  '', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

function fmt(n: number) {
  return n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function fmtK(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`
  return `$${fmt(n)}`
}

// ── Componente ────────────────────────────────────────────────────────────────

export default function ReportesPage() {
  const [periodos, setPeriodos] = useState<PeriodoBasico[]>([])
  const [periodoId, setPeriodoId] = useState<string>('')
  const [tab, setTab] = useState<'costo' | 'comparativo' | 'os'>('costo')

  const [costo, setCosto] = useState<CostoLaboral | null>(null)
  const [comparativo, setComparativo] = useState<ComparativoItem[]>([])
  const [os, setOs] = useState<ObraSocialData | null>(null)

  const [loadingCosto, setLoadingCosto] = useState(false)
  const [loadingComp, setLoadingComp] = useState(false)
  const [loadingOs, setLoadingOs] = useState(false)
  const [downloadingExcel, setDownloadingExcel] = useState(false)

  // Cargar períodos disponibles al montar
  useEffect(() => {
    api.get<PeriodoBasico[]>('/periodos').then(({ data }) => {
      const conLiquidaciones = data.filter((p) => p.estado !== 'BORRADOR')
      setPeriodos(conLiquidaciones)
      if (conLiquidaciones.length > 0) setPeriodoId(conLiquidaciones[0].id)
    })
    loadComparativo()
  }, [])

  // Cargar datos del período seleccionado
  useEffect(() => {
    if (!periodoId) return
    if (tab === 'costo') loadCosto()
    if (tab === 'os') loadOs()
  }, [periodoId, tab])

  useEffect(() => {
    if (tab === 'comparativo') loadComparativo()
  }, [tab])

  async function loadCosto() {
    setLoadingCosto(true)
    try {
      const { data } = await api.get<CostoLaboral>(`/reportes/costo-laboral/${periodoId}`)
      setCosto(data)
    } finally {
      setLoadingCosto(false)
    }
  }

  async function loadComparativo() {
    setLoadingComp(true)
    try {
      const { data } = await api.get<ComparativoItem[]>('/reportes/comparativo')
      setComparativo(data)
    } finally {
      setLoadingComp(false)
    }
  }

  async function loadOs() {
    setLoadingOs(true)
    try {
      const { data } = await api.get<ObraSocialData>(`/reportes/obra-social/${periodoId}`)
      setOs(data)
    } finally {
      setLoadingOs(false)
    }
  }

  async function downloadExcel() {
    if (!periodoId) return
    setDownloadingExcel(true)
    try {
      const res = await api.get(`/reportes/excel/${periodoId}`, { responseType: 'blob' })
      const url = URL.createObjectURL(new Blob([res.data]))
      const a = document.createElement('a')
      a.href = url
      const cd = res.headers['content-disposition'] ?? ''
      const match = cd.match(/filename="([^"]+)"/)
      a.download = match ? match[1] : `liquidacion_${periodoId}.xlsx`
      a.click()
      URL.revokeObjectURL(url)
    } finally {
      setDownloadingExcel(false)
    }
  }

  const periodoSeleccionado = periodos.find((p) => p.id === periodoId)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-base-content">Reportes</h1>
          <p className="text-sm text-base-content/50 mt-0.5">
            Costo laboral, comparativo y resúmenes del período
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Selector de período */}
          <div className="relative">
            <select
              className="select select-bordered select-sm pr-8"
              value={periodoId}
              onChange={(e) => setPeriodoId(e.target.value)}
              disabled={periodos.length === 0}
            >
              {periodos.length === 0 && <option value="">Sin períodos calculados</option>}
              {periodos.map((p) => (
                <option key={p.id} value={p.id}>
                  {MESES[p.mes]} {p.anio}
                </option>
              ))}
            </select>
          </div>

          {/* Excel */}
          <button
            className="btn btn-success btn-sm gap-2"
            onClick={downloadExcel}
            disabled={!periodoId || downloadingExcel}
            title="Exportar Excel completo"
          >
            {downloadingExcel
              ? <span className="loading loading-spinner loading-xs" />
              : <FileSpreadsheet className="w-4 h-4" />
            }
            Excel
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs tabs-boxed bg-base-200 w-fit">
        <button
          className={`tab gap-2 ${tab === 'costo' ? 'tab-active' : ''}`}
          onClick={() => setTab('costo')}
        >
          <BarChart3 className="w-4 h-4" />
          Costo laboral
        </button>
        <button
          className={`tab gap-2 ${tab === 'comparativo' ? 'tab-active' : ''}`}
          onClick={() => setTab('comparativo')}
        >
          <TrendingUp className="w-4 h-4" />
          Comparativo
        </button>
        <button
          className={`tab gap-2 ${tab === 'os' ? 'tab-active' : ''}`}
          onClick={() => setTab('os')}
        >
          <Building2 className="w-4 h-4" />
          Obra social
        </button>
      </div>

      {/* ── Tab: Costo laboral ────────────────────────────────────────────── */}
      {tab === 'costo' && (
        <div className="space-y-5">
          {loadingCosto ? (
            <div className="flex justify-center py-16">
              <span className="loading loading-spinner loading-md text-primary" />
            </div>
          ) : !costo ? (
            <div className="card bg-base-200 border border-base-300">
              <div className="card-body items-center py-12 text-base-content/40">
                Seleccioná un período para ver el reporte
              </div>
            </div>
          ) : (
            <>
              {/* Stats cards */}
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
                <StatCard label="Empleados" value={String(costo.resumen.empleados)} icon={<Users className="w-4 h-4" />} color="text-primary" />
                <StatCard label="Haberes brutos" value={fmtK(costo.resumen.totalHaberes)} icon={<BarChart3 className="w-4 h-4" />} color="text-success" />
                <StatCard label="Deducciones" value={fmtK(costo.resumen.totalDeducciones)} icon={<ChevronDown className="w-4 h-4" />} color="text-error" />
                <StatCard label="Neto pagado" value={fmtK(costo.resumen.totalNeto)} icon={<FileDown className="w-4 h-4" />} color="text-info" />
                <StatCard label="Costo total empresa" value={fmtK(costo.resumen.costoTotal)} icon={<TrendingUp className="w-4 h-4" />} color="text-warning" />
              </div>

              {/* Desglose contrib patronal */}
              <div className="card bg-base-200 border border-base-300">
                <div className="card-body py-4 px-5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-base-content/60">Contribuciones patronales</span>
                    <span className="font-semibold font-mono">${fmt(costo.resumen.totalContribPatronal)}</span>
                  </div>
                  <div className="text-xs text-base-content/40">
                    Costo total = Neto (${fmt(costo.resumen.totalNeto)}) + Contrib. (${fmt(costo.resumen.totalContribPatronal)})
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Por categoría */}
                <div className="card bg-base-200 border border-base-300">
                  <div className="card-body p-0">
                    <div className="px-5 py-4 border-b border-base-300">
                      <h3 className="font-semibold text-sm">Por categoría</h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="table table-sm">
                        <thead>
                          <tr className="text-base-content/50 text-xs uppercase">
                            <th>Categoría</th>
                            <th className="text-right">Empl.</th>
                            <th className="text-right">Haberes</th>
                            <th className="text-right">Costo total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {costo.porCategoria.map((cat) => (
                            <tr key={cat.nombre} className="hover:bg-base-300/30">
                              <td className="text-sm">{cat.nombre}</td>
                              <td className="text-right text-sm font-mono">{cat.empleados}</td>
                              <td className="text-right text-sm font-mono">${fmt(cat.haberes)}</td>
                              <td className="text-right text-sm font-mono font-semibold">${fmt(cat.costoTotal)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="font-semibold text-sm border-t border-base-300">
                            <td>Total</td>
                            <td className="text-right font-mono">{costo.resumen.empleados}</td>
                            <td className="text-right font-mono">${fmt(costo.resumen.totalHaberes)}</td>
                            <td className="text-right font-mono">${fmt(costo.resumen.costoTotal)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Por concepto */}
                <div className="card bg-base-200 border border-base-300">
                  <div className="card-body p-0">
                    <div className="px-5 py-4 border-b border-base-300">
                      <h3 className="font-semibold text-sm">Por concepto</h3>
                    </div>
                    <div className="overflow-x-auto max-h-80 overflow-y-auto">
                      <table className="table table-sm">
                        <thead>
                          <tr className="text-base-content/50 text-xs uppercase">
                            <th>Código</th>
                            <th>Concepto</th>
                            <th className="text-right">Tipo</th>
                            <th className="text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {costo.porConcepto.map((c) => (
                            <tr key={c.codigo} className="hover:bg-base-300/30">
                              <td className="font-mono text-xs text-base-content/60">{c.codigo}</td>
                              <td className="text-sm">{c.descripcion}</td>
                              <td className="text-right">
                                <span className={`badge badge-xs ${c.tipo === 'HABER' ? 'badge-success badge-outline' : 'badge-error badge-outline'}`}>
                                  {c.tipo === 'HABER' ? 'Haber' : 'Deducc.'}
                                </span>
                              </td>
                              <td className={`text-right text-sm font-mono ${c.tipo === 'DEDUCCION' ? 'text-error/80' : ''}`}>
                                ${fmt(Math.abs(c.total))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Tab: Comparativo ─────────────────────────────────────────────── */}
      {tab === 'comparativo' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-base-content/50">Todos los períodos con liquidaciones calculadas</p>
            <button className="btn btn-ghost btn-xs gap-1" onClick={loadComparativo}>
              <RefreshCw className="w-3 h-3" />
              Actualizar
            </button>
          </div>

          {loadingComp ? (
            <div className="flex justify-center py-16">
              <span className="loading loading-spinner loading-md text-primary" />
            </div>
          ) : comparativo.length === 0 ? (
            <div className="card bg-base-200 border border-base-300">
              <div className="card-body items-center py-12 text-base-content/40">
                No hay períodos calculados para comparar
              </div>
            </div>
          ) : (
            <div className="card bg-base-200 border border-base-300 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="table table-sm">
                  <thead>
                    <tr className="text-base-content/50 text-xs uppercase tracking-wide">
                      <th>Período</th>
                      <th className="text-right">Empl.</th>
                      <th className="text-right">Haberes brutos</th>
                      <th className="text-right">Deducciones</th>
                      <th className="text-right">Neto pagado</th>
                      <th className="text-right">Contrib. patronal</th>
                      <th className="text-right">Costo total</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparativo.map((p, i) => {
                      const prev = comparativo[i - 1]
                      const diff = prev ? ((p.costoTotal - prev.costoTotal) / prev.costoTotal) * 100 : null
                      return (
                        <tr key={p.id} className="hover:bg-base-300/30">
                          <td className="font-semibold">{MESES[p.mes]} {p.anio}</td>
                          <td className="text-right font-mono text-sm">{p.empleados}</td>
                          <td className="text-right font-mono text-sm">${fmt(p.totalHaberes)}</td>
                          <td className="text-right font-mono text-sm text-error/80">${fmt(p.totalDeducciones)}</td>
                          <td className="text-right font-mono text-sm font-semibold">${fmt(p.totalNeto)}</td>
                          <td className="text-right font-mono text-sm">${fmt(p.totalContribPatronal)}</td>
                          <td className="text-right font-mono text-sm font-bold">
                            ${fmt(p.costoTotal)}
                            {diff !== null && (
                              <span className={`ml-2 text-xs ${diff > 0 ? 'text-error' : 'text-success'}`}>
                                {diff > 0 ? '+' : ''}{diff.toFixed(1)}%
                              </span>
                            )}
                          </td>
                          <td>
                            <span className={`badge badge-xs ${p.estado === 'CERRADO' ? 'badge-success' : p.estado === 'EN_PROCESO' ? 'badge-warning' : 'badge-ghost'}`}>
                              {p.estado}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  {comparativo.length > 1 && (
                    <tfoot>
                      <tr className="font-bold border-t-2 border-base-300">
                        <td>Promedio</td>
                        <td className="text-right font-mono">
                          {Math.round(comparativo.reduce((s, p) => s + p.empleados, 0) / comparativo.length)}
                        </td>
                        <td className="text-right font-mono text-sm">
                          ${fmt(comparativo.reduce((s, p) => s + p.totalHaberes, 0) / comparativo.length)}
                        </td>
                        <td className="text-right font-mono text-sm text-error/80">
                          ${fmt(comparativo.reduce((s, p) => s + p.totalDeducciones, 0) / comparativo.length)}
                        </td>
                        <td className="text-right font-mono text-sm">
                          ${fmt(comparativo.reduce((s, p) => s + p.totalNeto, 0) / comparativo.length)}
                        </td>
                        <td className="text-right font-mono text-sm">
                          ${fmt(comparativo.reduce((s, p) => s + p.totalContribPatronal, 0) / comparativo.length)}
                        </td>
                        <td className="text-right font-mono text-sm">
                          ${fmt(comparativo.reduce((s, p) => s + p.costoTotal, 0) / comparativo.length)}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Tab: Obra social ─────────────────────────────────────────────── */}
      {tab === 'os' && (
        <div className="space-y-4">
          {loadingOs ? (
            <div className="flex justify-center py-16">
              <span className="loading loading-spinner loading-md text-primary" />
            </div>
          ) : !os ? (
            <div className="card bg-base-200 border border-base-300">
              <div className="card-body items-center py-12 text-base-content/40">
                Seleccioná un período para ver el resumen
              </div>
            </div>
          ) : (
            <>
              <p className="text-sm text-base-content/50">
                Aportes y contribuciones agrupados por obra social —{' '}
                {periodoSeleccionado ? `${MESES[periodoSeleccionado.mes]} ${periodoSeleccionado.anio}` : ''}
              </p>

              <div className="card bg-base-200 border border-base-300 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="table table-sm">
                    <thead>
                      <tr className="text-base-content/50 text-xs uppercase tracking-wide">
                        <th>Obra social</th>
                        <th className="text-right">Empleados</th>
                        <th className="text-right">Aporte empleado (3%)</th>
                        <th className="text-right">Contrib. patronal (6%)</th>
                        <th className="text-right">Total a transferir</th>
                      </tr>
                    </thead>
                    <tbody>
                      {os.porObraSocial.map((o) => (
                        <tr key={o.nombre} className="hover:bg-base-300/30">
                          <td className="font-medium">{o.nombre}</td>
                          <td className="text-right font-mono text-sm">{o.empleados}</td>
                          <td className="text-right font-mono text-sm">${fmt(o.aporteEmpleado)}</td>
                          <td className="text-right font-mono text-sm">${fmt(o.contribucionPatronal)}</td>
                          <td className="text-right font-mono text-sm font-bold">${fmt(o.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="font-bold border-t-2 border-base-300">
                        <td>Total</td>
                        <td className="text-right font-mono">
                          {os.porObraSocial.reduce((s, o) => s + o.empleados, 0)}
                        </td>
                        <td className="text-right font-mono">
                          ${fmt(os.porObraSocial.reduce((s, o) => s + o.aporteEmpleado, 0))}
                        </td>
                        <td className="text-right font-mono">
                          ${fmt(os.porObraSocial.reduce((s, o) => s + o.contribucionPatronal, 0))}
                        </td>
                        <td className="text-right font-mono">
                          ${fmt(os.porObraSocial.reduce((s, o) => s + o.total, 0))}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

// ── StatCard ──────────────────────────────────────────────────────────────────

function StatCard({ label, value, icon, color }: {
  label: string
  value: string
  icon: React.ReactNode
  color: string
}) {
  return (
    <div className="card bg-base-200 border border-base-300">
      <div className="card-body p-4 gap-2">
        <div className={`w-7 h-7 rounded-lg bg-base-300 flex items-center justify-center ${color}`}>
          {icon}
        </div>
        <div>
          <p className="text-xs text-base-content/50">{label}</p>
          <p className="text-lg font-bold font-mono">{value}</p>
        </div>
      </div>
    </div>
  )
}
