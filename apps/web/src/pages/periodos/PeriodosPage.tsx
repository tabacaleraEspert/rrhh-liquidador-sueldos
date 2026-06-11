import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, FileText, ChevronRight, Lock } from 'lucide-react'
import { api } from '@/lib/api'

interface Periodo {
  id: string
  anio: number
  mes: number
  tipo: 'MENSUAL' | 'SAC_JUNIO' | 'SAC_DICIEMBRE'
  estado: 'BORRADOR' | 'EN_PROCESO' | 'CERRADO' | 'EXPORTADO'
  fechaDesde: string
  fechaHasta: string
  cerradoEn: string | null
  novedadesHumandSyncedAt: string | null
  _count: { liquidaciones: number }
}

const MESES = [
  '', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

const ESTADO_BADGE: Record<Periodo['estado'], string> = {
  BORRADOR: 'badge-ghost',
  EN_PROCESO: 'badge-warning',
  CERRADO: 'badge-success',
  EXPORTADO: 'badge-info',
}

const TIPO_BADGE: Record<Periodo['tipo'], string> = {
  MENSUAL: 'badge-outline',
  SAC_JUNIO: 'badge-primary badge-outline',
  SAC_DICIEMBRE: 'badge-primary badge-outline',
}

const TIPO_LABEL: Record<Periodo['tipo'], string> = {
  MENSUAL: 'Mensual',
  SAC_JUNIO: 'SAC Junio',
  SAC_DICIEMBRE: 'SAC Diciembre',
}

function calcFechas(anio: number, mes: number) {
  const mesAnterior = mes === 1 ? 12 : mes - 1
  const anioAnterior = mes === 1 ? anio - 1 : anio
  const desde = `${anioAnterior}-${String(mesAnterior).padStart(2, '0')}-26`
  const hasta = `${anio}-${String(mes).padStart(2, '0')}-25`
  return { desde, hasta }
}

function inferirTipo(mes: number): 'MENSUAL' | 'SAC_JUNIO' | 'SAC_DICIEMBRE' {
  if (mes === 6) return 'SAC_JUNIO'
  if (mes === 12) return 'SAC_DICIEMBRE'
  return 'MENSUAL'
}

export default function PeriodosPage() {
  const navigate = useNavigate()
  const [periodos, setPeriodos] = useState<Periodo[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)

  const hoy = new Date()
  const [formAnio, setFormAnio] = useState(hoy.getFullYear())
  const [formMes, setFormMes] = useState(hoy.getMonth() + 1)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const { data } = await api.get<Periodo[]>('/periodos')
      setPeriodos(data)
    } finally {
      setLoading(false)
    }
  }

  async function createPeriodo() {
    setSaving(true)
    setError(null)
    const { desde, hasta } = calcFechas(formAnio, formMes)
    try {
      await api.post('/periodos', {
        anio: formAnio,
        mes: formMes,
        tipo: inferirTipo(formMes),
        fechaDesde: desde,
        fechaHasta: hasta,
      })
      setShowModal(false)
      load()
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Error al crear el período')
    } finally {
      setSaving(false)
    }
  }

  const { desde, hasta } = calcFechas(formAnio, formMes)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-base-content">Períodos de liquidación</h1>
          <p className="text-sm text-base-content/50 mt-0.5">
            Gestión de períodos mensuales (26 al 25)
          </p>
        </div>
        <button className="btn btn-primary btn-sm gap-2" onClick={() => setShowModal(true)}>
          <Plus className="w-4 h-4" />
          Nuevo período
        </button>
      </div>

      {/* Tabla */}
      {loading ? (
        <div className="flex justify-center py-16">
          <span className="loading loading-spinner loading-md text-primary" />
        </div>
      ) : periodos.length === 0 ? (
        <div className="card bg-base-200 border border-base-300">
          <div className="card-body items-center text-center py-16">
            <FileText className="w-12 h-12 text-base-content/20 mb-3" />
            <p className="text-base-content/50">No hay períodos creados</p>
            <button className="btn btn-primary btn-sm mt-4 gap-2" onClick={() => setShowModal(true)}>
              <Plus className="w-4 h-4" />
              Crear primer período
            </button>
          </div>
        </div>
      ) : (
        <div className="card bg-base-200 border border-base-300 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr className="text-base-content/50 text-xs uppercase tracking-wide">
                  <th>Período</th>
                  <th>Fechas</th>
                  <th>Tipo</th>
                  <th>Estado</th>
                  <th className="text-right">Liquidaciones</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {periodos.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-base-300/50 cursor-pointer transition-colors"
                    onClick={() => navigate(`/periodos/${p.id}`)}
                  >
                    <td className="font-semibold">
                      {MESES[p.mes]} {p.anio}
                    </td>
                    <td className="text-base-content/60 text-xs font-mono">
                      {p.fechaDesde.slice(0, 10)} → {p.fechaHasta.slice(0, 10)}
                    </td>
                    <td>
                      <span className={`badge badge-sm ${TIPO_BADGE[p.tipo]}`}>
                        {TIPO_LABEL[p.tipo]}
                      </span>
                    </td>
                    <td>
                      <span className={`badge badge-sm ${ESTADO_BADGE[p.estado]}`}>
                        {p.estado === 'CERRADO' && <Lock className="w-2.5 h-2.5 mr-1" />}
                        {p.estado}
                      </span>
                    </td>
                    <td className="text-right font-mono text-sm">
                      {p._count.liquidaciones}
                    </td>
                    <td>
                      <ChevronRight className="w-4 h-4 text-base-content/30" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal nuevo período */}
      {showModal && (
        <div className="modal modal-open">
          <div className="modal-box max-w-md">
            <h3 className="font-bold text-lg mb-4">Nuevo período</h3>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="form-control">
                  <label className="label"><span className="label-text text-xs">Año</span></label>
                  <input
                    type="number"
                    className="input input-bordered input-sm"
                    value={formAnio}
                    min={2020}
                    max={2099}
                    onChange={(e) => setFormAnio(Number(e.target.value))}
                  />
                </div>
                <div className="form-control">
                  <label className="label"><span className="label-text text-xs">Mes</span></label>
                  <select
                    className="select select-bordered select-sm"
                    value={formMes}
                    onChange={(e) => setFormMes(Number(e.target.value))}
                  >
                    {MESES.slice(1).map((m, i) => (
                      <option key={i + 1} value={i + 1}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="bg-base-300 rounded-lg px-4 py-3 text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-base-content/50">Desde</span>
                  <span className="font-mono">{desde}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-base-content/50">Hasta</span>
                  <span className="font-mono">{hasta}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-base-content/50">Tipo</span>
                  <span className="font-medium">{TIPO_LABEL[inferirTipo(formMes)]}</span>
                </div>
              </div>

              {error && (
                <div className="alert alert-error py-2 text-sm">{error}</div>
              )}
            </div>

            <div className="modal-action">
              <button className="btn btn-ghost btn-sm" onClick={() => { setShowModal(false); setError(null) }}>
                Cancelar
              </button>
              <button
                className="btn btn-primary btn-sm"
                onClick={createPeriodo}
                disabled={saving}
              >
                {saving && <span className="loading loading-spinner loading-xs" />}
                Crear período
              </button>
            </div>
          </div>
          <div className="modal-backdrop bg-black/40" onClick={() => { setShowModal(false); setError(null) }} />
        </div>
      )}
    </div>
  )
}
