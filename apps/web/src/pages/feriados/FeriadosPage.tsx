import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Download, Plus, Trash2, X } from 'lucide-react'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

interface Feriado {
  id: string
  fecha: string
  nombre: string
  tipo: 'NACIONAL' | 'PROVINCIAL' | 'NO_LABORABLE'
}

const TIPO_LABEL: Record<Feriado['tipo'], string> = {
  NACIONAL: 'Nacional',
  PROVINCIAL: 'Provincial',
  NO_LABORABLE: 'No laborable',
}

const TIPO_BADGE: Record<Feriado['tipo'], string> = {
  NACIONAL: 'badge-info',
  PROVINCIAL: 'badge-success',
  NO_LABORABLE: 'badge-warning',
}

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

const DIAS_SEMANA = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

function agruparPorMes(feriados: Feriado[]): Map<number, Feriado[]> {
  const mapa = new Map<number, Feriado[]>()
  for (const f of feriados) {
    const mes = new Date(f.fecha).getUTCMonth()
    if (!mapa.has(mes)) mapa.set(mes, [])
    mapa.get(mes)!.push(f)
  }
  return mapa
}

function diaSemana(isoDate: string): string {
  return DIAS_SEMANA[new Date(isoDate).getUTCDay()]
}

function formatDia(isoDate: string): string {
  return new Date(isoDate).getUTCDate().toString().padStart(2, '0')
}

const EMPTY_FORM = { fecha: '', nombre: '', tipo: 'NACIONAL' as Feriado['tipo'] }

export default function FeriadosPage() {
  const anioActual = new Date().getFullYear()
  const [anio, setAnio] = useState(anioActual)
  const [feriados, setFeriados] = useState<Feriado[]>([])
  const [aniosDisponibles, setAniosDisponibles] = useState<number[]>([])
  const [loading, setLoading] = useState(true)
  const [seeding, setSeeding] = useState(false)

  const [modal, setModal] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const nombreRef = useRef<HTMLInputElement>(null)

  const fetchFeriados = async (year = anio) => {
    setLoading(true)
    const [ferRes, aniosRes] = await Promise.all([
      api.get<Feriado[]>(`/feriados?anio=${year}`),
      api.get<number[]>('/feriados/anios'),
    ])
    setFeriados(ferRes.data)
    // Asegurarse de mostrar los años +/- 1 del actual aunque no tengan datos
    const set = new Set([...aniosRes.data, anioActual, anioActual + 1])
    setAniosDisponibles(Array.from(set).sort((a, b) => b - a))
    setLoading(false)
  }

  useEffect(() => { fetchFeriados(anio) }, [anio])

  const handleSeedAnio = async () => {
    if (!confirm(`¿Cargar feriados nacionales de Argentina para el año ${anio}? Los existentes no se modificarán.`)) return
    setSeeding(true)
    try {
      const res = await api.post<{ creados: number; omitidos: number }>(`/feriados/seed/${anio}`)
      await fetchFeriados(anio)
      if (res.data.creados === 0) {
        alert(`Ya estaban cargados todos los feriados de ${anio}.`)
      }
    } finally {
      setSeeding(false)
    }
  }

  const handleDelete = async (id: string, nombre: string) => {
    if (!confirm(`¿Eliminar "${nombre}"?`)) return
    await api.delete(`/feriados/${id}`)
    setFeriados((prev) => prev.filter((f) => f.id !== id))
  }

  const openModal = () => {
    setForm({ ...EMPTY_FORM, fecha: `${anio}-01-01` })
    setFormError('')
    setModal(true)
    setTimeout(() => nombreRef.current?.focus(), 50)
  }

  const handleSave = async () => {
    if (!form.fecha || !form.nombre.trim()) {
      setFormError('Fecha y nombre son obligatorios')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await api.post('/feriados', form)
      setModal(false)
      await fetchFeriados(anio)
    } catch (err: any) {
      setFormError(err.response?.data?.message ?? 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  const porMes = agruparPorMes(feriados)

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-base-content flex items-center gap-2">
            <CalendarDays className="w-6 h-6 text-primary" />
            Feriados
          </h1>
          <p className="text-xs text-base-content/40 mt-1">
            Nacionales + Provincia de Buenos Aires
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleSeedAnio}
            disabled={seeding}
            className="btn btn-outline btn-sm gap-2"
            title={`Cargar feriados nacionales de Argentina para ${anio}`}
          >
            {seeding
              ? <span className="loading loading-spinner loading-xs" />
              : <Download className="w-4 h-4" />
            }
            Cargar nacionales {anio}
          </button>
          <button onClick={openModal} className="btn btn-primary btn-sm gap-2">
            <Plus className="w-4 h-4" />
            Agregar
          </button>
        </div>
      </div>

      {/* Año selector */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setAnio((y) => y - 1)}
          className="btn btn-ghost btn-sm btn-circle"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex gap-1">
          {aniosDisponibles.slice(0, 4).reverse().map((y) => (
            <button
              key={y}
              onClick={() => setAnio(y)}
              className={cn(
                'btn btn-sm min-w-[4rem]',
                anio === y ? 'btn-primary' : 'btn-ghost',
              )}
            >
              {y}
            </button>
          ))}
        </div>

        <button
          onClick={() => setAnio((y) => y + 1)}
          className="btn btn-ghost btn-sm btn-circle"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        {!loading && (
          <span className="text-sm text-base-content/40 ml-2">
            {feriados.length} feriados
          </span>
        )}
      </div>

      {/* Contenido */}
      {loading ? (
        <div className="flex justify-center py-16">
          <span className="loading loading-spinner loading-md text-primary" />
        </div>
      ) : feriados.length === 0 ? (
        <div className="card bg-base-200 border border-base-300 p-12 text-center">
          <CalendarDays className="w-10 h-10 text-base-content/20 mx-auto mb-3" />
          <p className="text-base-content/50 text-sm">
            No hay feriados cargados para {anio}.
          </p>
          <p className="text-base-content/30 text-xs mt-1">
            Usá "Cargar nacionales {anio}" para importar los feriados de Argentina automáticamente.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {MESES.map((mesNombre, mesIdx) => {
            const feriadosMes = porMes.get(mesIdx) ?? []
            if (feriadosMes.length === 0) return null
            return (
              <div key={mesIdx} className="card bg-base-200 border border-base-300">
                <div className="card-body p-4">
                  <h3 className="font-semibold text-sm text-base-content/60 uppercase tracking-wider mb-3">
                    {mesNombre}
                  </h3>
                  <ul className="space-y-2">
                    {feriadosMes.map((f) => (
                      <li key={f.id} className="flex items-center gap-3 group">
                        <div className="text-center w-10 shrink-0">
                          <div className="text-lg font-bold text-primary leading-none">
                            {formatDia(f.fecha)}
                          </div>
                          <div className="text-[10px] text-base-content/40 uppercase">
                            {diaSemana(f.fecha)}
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{f.nombre}</p>
                          <span className={cn('badge badge-xs mt-0.5', TIPO_BADGE[f.tipo])}>
                            {TIPO_LABEL[f.tipo]}
                          </span>
                        </div>
                        <button
                          onClick={() => handleDelete(f.id, f.nombre)}
                          className="btn btn-ghost btn-xs opacity-0 group-hover:opacity-100 text-error/60 hover:text-error transition-opacity"
                          title="Eliminar"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal */}
      {modal && (
        <dialog className="modal modal-open">
          <div className="modal-box max-w-sm">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg">Agregar feriado</h3>
              <button onClick={() => setModal(false)} className="btn btn-ghost btn-sm btn-circle">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Nombre</span></div>
                <input
                  ref={nombreRef}
                  type="text"
                  className="input input-bordered input-sm"
                  value={form.nombre}
                  onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                  placeholder="Ej: Día del Trabajador"
                  maxLength={100}
                />
              </label>

              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Fecha</span></div>
                <input
                  type="date"
                  className="input input-bordered input-sm"
                  value={form.fecha}
                  onChange={(e) => setForm((f) => ({ ...f, fecha: e.target.value }))}
                />
              </label>

              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Tipo</span></div>
                <select
                  className="select select-bordered select-sm"
                  value={form.tipo}
                  onChange={(e) => setForm((f) => ({ ...f, tipo: e.target.value as Feriado['tipo'] }))}
                >
                  <option value="NACIONAL">Nacional</option>
                  <option value="PROVINCIAL">Provincial</option>
                  <option value="NO_LABORABLE">No laborable</option>
                </select>
              </label>

              {formError && <p className="text-error text-sm">{formError}</p>}
            </div>

            <div className="modal-action">
              <button onClick={() => setModal(false)} className="btn btn-ghost btn-sm">Cancelar</button>
              <button onClick={handleSave} disabled={saving} className="btn btn-primary btn-sm">
                {saving ? <span className="loading loading-spinner loading-xs" /> : 'Guardar'}
              </button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={() => setModal(false)} />
        </dialog>
      )}
    </div>
  )
}
