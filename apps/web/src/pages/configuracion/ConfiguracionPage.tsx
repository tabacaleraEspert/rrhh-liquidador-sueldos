import { useEffect, useRef, useState } from 'react'
import { Settings, Plus, Trash2, X, AlertTriangle } from 'lucide-react'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

// ── Tipos ─────────────────────────────────────────────────────────────────────

interface TramoAntiguedad {
  aniosDesde: number
  aniosHasta: number | null
  porcentaje: number
}

interface ConvenioVersion {
  id: string
  vigenciaDesde: string
  divisor: number
  porcentajePresentismo: string
  basePresentismo: 'BASICO' | 'BASICO_MAS_ANTIGUEDAD'
  cuotaSindical: string
  cuotaSolidaria: string
  tramosAntiguedad: TramoAntiguedad[]
  notas: string | null
  createdAt: string
}

interface ParametroPrevisional {
  id: string
  vigenciaDesde: string
  jubilacionEmpleado: string
  inssjpEmpleado: string
  obraSocialEmpleado: string
  jubilacionPatronal: string
  asignacionesFamiliares: string
  fondoDesempleo: string
  inssjpPatronal: string
  obraSocialPatronal: string
  topeMaximoImponible: string | null
  notas: string | null
  createdAt: string
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function pct(val: string | number) {
  return `${parseFloat(String(val)).toFixed(2)}%`
}

function formatPesos(val: string | number) {
  return Number(val).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })
}

// ── Convenio Form ─────────────────────────────────────────────────────────────

const TRAMOS_DEFAULT: TramoAntiguedad[] = [
  { aniosDesde: 1, aniosHasta: 5, porcentaje: 1.0 },
  { aniosDesde: 5, aniosHasta: 10, porcentaje: 1.5 },
  { aniosDesde: 10, aniosHasta: 20, porcentaje: 2.0 },
  { aniosDesde: 20, aniosHasta: null, porcentaje: 3.0 },
]

interface ConvenioForm {
  vigenciaDesde: string
  divisor: string
  porcentajePresentismo: string
  basePresentismo: 'BASICO' | 'BASICO_MAS_ANTIGUEDAD'
  cuotaSindical: string
  cuotaSolidaria: string
  notas: string
  tramos: TramoAntiguedad[]
}

const EMPTY_CONVENIO: ConvenioForm = {
  vigenciaDesde: '',
  divisor: '200',
  porcentajePresentismo: '8.33',
  basePresentismo: 'BASICO',
  cuotaSindical: '2.5',
  cuotaSolidaria: '0',
  notas: '',
  tramos: TRAMOS_DEFAULT,
}

// ── Parámetros Form ───────────────────────────────────────────────────────────

interface ParamForm {
  vigenciaDesde: string
  jubilacionEmpleado: string
  inssjpEmpleado: string
  obraSocialEmpleado: string
  jubilacionPatronal: string
  asignacionesFamiliares: string
  fondoDesempleo: string
  inssjpPatronal: string
  obraSocialPatronal: string
  topeMaximoImponible: string
  notas: string
}

const EMPTY_PARAM: ParamForm = {
  vigenciaDesde: '',
  jubilacionEmpleado: '11',
  inssjpEmpleado: '3',
  obraSocialEmpleado: '3',
  jubilacionPatronal: '16',
  asignacionesFamiliares: '4.44',
  fondoDesempleo: '0.89',
  inssjpPatronal: '1.5',
  obraSocialPatronal: '6',
  topeMaximoImponible: '',
  notas: '',
}

// ── Componente principal ──────────────────────────────────────────────────────

type Tab = 'convenio' | 'parametros'

export default function ConfiguracionPage() {
  const [tab, setTab] = useState<Tab>('convenio')

  // Convenio
  const [convenios, setConvenios] = useState<ConvenioVersion[]>([])
  const [loadingConvenio, setLoadingConvenio] = useState(true)
  const [convenioModal, setConvenioModal] = useState(false)
  const [convenioForm, setConvenioForm] = useState<ConvenioForm>(EMPTY_CONVENIO)
  const [convenioSaving, setConvenioSaving] = useState(false)
  const [convenioError, setConvenioError] = useState('')
  const convenioDesdeRef = useRef<HTMLInputElement>(null)

  // Parámetros previsionales
  const [parametros, setParametros] = useState<ParametroPrevisional[]>([])
  const [loadingParam, setLoadingParam] = useState(true)
  const [paramModal, setParamModal] = useState(false)
  const [paramForm, setParamForm] = useState<ParamForm>(EMPTY_PARAM)
  const [paramSaving, setParamSaving] = useState(false)
  const [paramError, setParamError] = useState('')
  const paramDesdeRef = useRef<HTMLInputElement>(null)

  const fetchConvenios = async () => {
    setLoadingConvenio(true)
    const res = await api.get<ConvenioVersion[]>('/configuracion/convenio')
    setConvenios(res.data)
    setLoadingConvenio(false)
  }

  const fetchParametros = async () => {
    setLoadingParam(true)
    const res = await api.get<ParametroPrevisional[]>('/configuracion/parametros-previsionales')
    setParametros(res.data)
    setLoadingParam(false)
  }

  useEffect(() => { fetchConvenios(); fetchParametros() }, [])

  // ── Convenio CRUD ─────────────────────────────────────────────────────────

  const openConvenioModal = () => {
    setConvenioForm(EMPTY_CONVENIO)
    setConvenioError('')
    setConvenioModal(true)
    setTimeout(() => convenioDesdeRef.current?.focus(), 50)
  }

  const setTramo = (idx: number, field: keyof TramoAntiguedad, value: string) => {
    setConvenioForm((f) => {
      const tramos = [...f.tramos]
      tramos[idx] = {
        ...tramos[idx],
        [field]: field === 'aniosHasta' && value === ''
          ? null
          : parseFloat(value) || 0,
      }
      return { ...f, tramos }
    })
  }

  const saveConvenio = async () => {
    if (!convenioForm.vigenciaDesde) {
      setConvenioError('La fecha de vigencia es obligatoria')
      return
    }
    setConvenioSaving(true)
    setConvenioError('')
    try {
      await api.post('/configuracion/convenio', {
        vigenciaDesde: convenioForm.vigenciaDesde,
        divisor: parseInt(convenioForm.divisor) || 200,
        porcentajePresentismo: parseFloat(convenioForm.porcentajePresentismo),
        basePresentismo: convenioForm.basePresentismo,
        cuotaSindical: parseFloat(convenioForm.cuotaSindical),
        cuotaSolidaria: parseFloat(convenioForm.cuotaSolidaria) || 0,
        tramosAntiguedad: convenioForm.tramos,
        notas: convenioForm.notas || undefined,
      })
      setConvenioModal(false)
      fetchConvenios()
    } catch (err: any) {
      setConvenioError(err.response?.data?.message ?? 'Error al guardar')
    } finally {
      setConvenioSaving(false)
    }
  }

  const deleteConvenio = async (id: string) => {
    if (!confirm('¿Eliminar esta versión del convenio?')) return
    await api.delete(`/configuracion/convenio/${id}`)
    fetchConvenios()
  }

  // ── Parámetros CRUD ───────────────────────────────────────────────────────

  const openParamModal = () => {
    setParamForm(EMPTY_PARAM)
    setParamError('')
    setParamModal(true)
    setTimeout(() => paramDesdeRef.current?.focus(), 50)
  }

  const saveParam = async () => {
    if (!paramForm.vigenciaDesde) {
      setParamError('La fecha de vigencia es obligatoria')
      return
    }
    setParamSaving(true)
    setParamError('')
    try {
      await api.post('/configuracion/parametros-previsionales', {
        vigenciaDesde: paramForm.vigenciaDesde,
        jubilacionEmpleado: parseFloat(paramForm.jubilacionEmpleado),
        inssjpEmpleado: parseFloat(paramForm.inssjpEmpleado),
        obraSocialEmpleado: parseFloat(paramForm.obraSocialEmpleado),
        jubilacionPatronal: parseFloat(paramForm.jubilacionPatronal),
        asignacionesFamiliares: parseFloat(paramForm.asignacionesFamiliares),
        fondoDesempleo: parseFloat(paramForm.fondoDesempleo),
        inssjpPatronal: parseFloat(paramForm.inssjpPatronal),
        obraSocialPatronal: parseFloat(paramForm.obraSocialPatronal),
        topeMaximoImponible: paramForm.topeMaximoImponible ? parseFloat(paramForm.topeMaximoImponible) : undefined,
        notas: paramForm.notas || undefined,
      })
      setParamModal(false)
      fetchParametros()
    } catch (err: any) {
      setParamError(err.response?.data?.message ?? 'Error al guardar')
    } finally {
      setParamSaving(false)
    }
  }

  const deleteParam = async (id: string) => {
    if (!confirm('¿Eliminar estos parámetros previsionales?')) return
    await api.delete(`/configuracion/parametros-previsionales/${id}`)
    fetchParametros()
  }

  // ── Render ────────────────────────────────────────────────────────────────

  const vigente = convenios[0]
  const paramVigente = parametros[0]

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-base-content flex items-center gap-2">
            <Settings className="w-6 h-6 text-primary" />
            Configuración
          </h1>
          <p className="text-xs text-base-content/40 mt-1">Parámetros CCT 410/05 y alícuotas AFIP</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs tabs-bordered">
        <button
          className={cn('tab', tab === 'convenio' && 'tab-active')}
          onClick={() => setTab('convenio')}
        >
          Convenio CCT
        </button>
        <button
          className={cn('tab', tab === 'parametros' && 'tab-active')}
          onClick={() => setTab('parametros')}
        >
          Parámetros AFIP
        </button>
      </div>

      {/* ── Tab Convenio ───────────────────────────────────────────────────── */}
      {tab === 'convenio' && (
        <div className="space-y-4">
          {/* Versión vigente */}
          {!loadingConvenio && vigente && (
            <div className="card bg-base-200 border border-base-300 p-5">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <p className="text-xs text-base-content/50 uppercase tracking-wider font-semibold mb-1">Versión vigente</p>
                  <p className="text-lg font-bold text-base-content">
                    Desde {formatDate(vigente.vigenciaDesde)}
                  </p>
                </div>
                {vigente.notas && (
                  <div className="flex items-center gap-1.5 text-xs text-warning/80 bg-warning/10 px-2.5 py-1.5 rounded-lg max-w-xs">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{vigente.notas}</span>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Divisor" value={String(vigente.divisor)} unit="días" />
                <StatCard label="Presentismo" value={pct(vigente.porcentajePresentismo)} unit={vigente.basePresentismo === 'BASICO' ? 'sobre básico' : 'sobre básico + antig.'} />
                <StatCard label="Cuota sindical" value={pct(vigente.cuotaSindical)} />
                <StatCard label="Cuota solidaria" value={pct(vigente.cuotaSolidaria)} />
              </div>
              {vigente.tramosAntiguedad?.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-semibold text-base-content/50 uppercase tracking-wider mb-2">Antigüedad — tramos</p>
                  <div className="flex flex-wrap gap-2">
                    {vigente.tramosAntiguedad.map((t, i) => (
                      <span key={i} className="badge badge-ghost text-xs font-mono">
                        {t.aniosDesde}–{t.aniosHasta ?? '∞'} años → {t.porcentaje}% / año
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Historial + botón */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-base-content/50 font-semibold uppercase tracking-wider">
              Historial de versiones
            </p>
            <button onClick={openConvenioModal} className="btn btn-primary btn-sm gap-2">
              <Plus className="w-4 h-4" />
              Nueva versión
            </button>
          </div>

          <div className="card bg-base-200 border border-base-300 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr className="border-base-300 bg-base-300/50">
                    <th className="text-base-content/60 font-medium">Vigente desde</th>
                    <th className="text-base-content/60 font-medium">Divisor</th>
                    <th className="text-base-content/60 font-medium">Presentismo</th>
                    <th className="text-base-content/60 font-medium">Cuota sindical</th>
                    <th className="text-base-content/60 font-medium">Notas</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {loadingConvenio ? (
                    <tr><td colSpan={6} className="text-center py-10"><span className="loading loading-spinner loading-md text-primary" /></td></tr>
                  ) : convenios.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-10 text-base-content/40">Sin versiones cargadas.</td></tr>
                  ) : (
                    convenios.map((cv, i) => (
                      <tr key={cv.id} className="border-base-300 hover:bg-base-300/30 transition-colors">
                        <td className="font-medium">
                          {formatDate(cv.vigenciaDesde)}
                          {i === 0 && <span className="badge badge-success badge-xs ml-2">vigente</span>}
                        </td>
                        <td className="font-mono text-sm">{cv.divisor}</td>
                        <td className="text-sm">{pct(cv.porcentajePresentismo)}</td>
                        <td className="text-sm">{pct(cv.cuotaSindical)}</td>
                        <td className="text-xs text-base-content/50 max-w-xs truncate">{cv.notas ?? '—'}</td>
                        <td>
                          <button
                            onClick={() => deleteConvenio(cv.id)}
                            className="btn btn-ghost btn-xs text-error/60 hover:text-error"
                            title="Eliminar versión"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Tab Parámetros AFIP ─────────────────────────────────────────────── */}
      {tab === 'parametros' && (
        <div className="space-y-4">
          {/* Vigente */}
          {!loadingParam && paramVigente && (
            <div className="card bg-base-200 border border-base-300 p-5">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <p className="text-xs text-base-content/50 uppercase tracking-wider font-semibold mb-1">Vigentes desde</p>
                  <p className="text-lg font-bold">{formatDate(paramVigente.vigenciaDesde)}</p>
                </div>
                {paramVigente.notas && (
                  <div className="flex items-center gap-1.5 text-xs text-info/80 bg-info/10 px-2.5 py-1.5 rounded-lg max-w-xs">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{paramVigente.notas}</span>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-semibold text-base-content/50 uppercase tracking-wider mb-2">Aportes empleado</p>
                  <div className="grid grid-cols-3 gap-2">
                    <StatCard label="Jubilación" value={pct(paramVigente.jubilacionEmpleado)} />
                    <StatCard label="INSSJP" value={pct(paramVigente.inssjpEmpleado)} />
                    <StatCard label="Obra Social" value={pct(paramVigente.obraSocialEmpleado)} />
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-base-content/50 uppercase tracking-wider mb-2">Contribuciones patronales</p>
                  <div className="grid grid-cols-4 gap-2">
                    <StatCard label="Jubilación" value={pct(paramVigente.jubilacionPatronal)} />
                    <StatCard label="Asig. Fam." value={pct(paramVigente.asignacionesFamiliares)} />
                    <StatCard label="FNE" value={pct(paramVigente.fondoDesempleo)} />
                    <StatCard label="INSSJP" value={pct(paramVigente.inssjpPatronal)} />
                  </div>
                </div>
              </div>
              {paramVigente.topeMaximoImponible && (
                <p className="text-xs text-base-content/50 mt-3">
                  Tope máximo imponible: {formatPesos(paramVigente.topeMaximoImponible)}
                </p>
              )}
            </div>
          )}

          <div className="flex items-center justify-between">
            <p className="text-sm text-base-content/50 font-semibold uppercase tracking-wider">
              Historial
            </p>
            <button onClick={openParamModal} className="btn btn-primary btn-sm gap-2">
              <Plus className="w-4 h-4" />
              Nueva versión
            </button>
          </div>

          <div className="card bg-base-200 border border-base-300 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="table table-sm">
                <thead>
                  <tr className="border-base-300 bg-base-300/50">
                    <th className="text-base-content/60 font-medium">Vigente desde</th>
                    <th className="text-base-content/60 font-medium">Jubil. emp.</th>
                    <th className="text-base-content/60 font-medium">INSSJP emp.</th>
                    <th className="text-base-content/60 font-medium">OS emp.</th>
                    <th className="text-base-content/60 font-medium">Patronal total</th>
                    <th className="text-base-content/60 font-medium">Tope imponible</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {loadingParam ? (
                    <tr><td colSpan={7} className="text-center py-10"><span className="loading loading-spinner loading-md text-primary" /></td></tr>
                  ) : parametros.length === 0 ? (
                    <tr><td colSpan={7} className="text-center py-10 text-base-content/40">Sin parámetros cargados.</td></tr>
                  ) : (
                    parametros.map((p, i) => {
                      const patronalTotal = (
                        parseFloat(p.jubilacionPatronal) +
                        parseFloat(p.asignacionesFamiliares) +
                        parseFloat(p.fondoDesempleo) +
                        parseFloat(p.inssjpPatronal) +
                        parseFloat(p.obraSocialPatronal)
                      )
                      return (
                        <tr key={p.id} className="border-base-300 hover:bg-base-300/30 transition-colors">
                          <td className="font-medium">
                            {formatDate(p.vigenciaDesde)}
                            {i === 0 && <span className="badge badge-success badge-xs ml-2">vigente</span>}
                          </td>
                          <td className="text-sm font-mono">{pct(p.jubilacionEmpleado)}</td>
                          <td className="text-sm font-mono">{pct(p.inssjpEmpleado)}</td>
                          <td className="text-sm font-mono">{pct(p.obraSocialEmpleado)}</td>
                          <td className="text-sm font-mono">{pct(patronalTotal)}</td>
                          <td className="text-sm text-base-content/60">
                            {p.topeMaximoImponible ? formatPesos(p.topeMaximoImponible) : <span className="text-base-content/30">—</span>}
                          </td>
                          <td>
                            <button
                              onClick={() => deleteParam(p.id)}
                              className="btn btn-ghost btn-xs text-error/60 hover:text-error"
                              title="Eliminar"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Convenio ──────────────────────────────────────────────────── */}
      {convenioModal && (
        <dialog className="modal modal-open">
          <div className="modal-box max-w-2xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg">Nueva versión del convenio CCT</h3>
              <button onClick={() => setConvenioModal(false)} className="btn btn-ghost btn-sm btn-circle">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="form-control col-span-2">
                <div className="label"><span className="label-text text-sm">Vigente desde</span></div>
                <input ref={convenioDesdeRef} type="date" className="input input-bordered input-sm"
                  value={convenioForm.vigenciaDesde}
                  onChange={(e) => setConvenioForm((f) => ({ ...f, vigenciaDesde: e.target.value }))} />
              </label>

              <label className="form-control">
                <div className="label">
                  <span className="label-text text-sm">Divisor</span>
                  <span className="label-text-alt text-base-content/40">días</span>
                </div>
                <input type="number" min="1" className="input input-bordered input-sm"
                  value={convenioForm.divisor}
                  onChange={(e) => setConvenioForm((f) => ({ ...f, divisor: e.target.value }))} />
              </label>

              <label className="form-control">
                <div className="label">
                  <span className="label-text text-sm">% Presentismo</span>
                </div>
                <input type="number" step="0.01" min="0" className="input input-bordered input-sm"
                  value={convenioForm.porcentajePresentismo}
                  onChange={(e) => setConvenioForm((f) => ({ ...f, porcentajePresentismo: e.target.value }))} />
              </label>

              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Base presentismo</span></div>
                <select className="select select-bordered select-sm"
                  value={convenioForm.basePresentismo}
                  onChange={(e) => setConvenioForm((f) => ({ ...f, basePresentismo: e.target.value as 'BASICO' | 'BASICO_MAS_ANTIGUEDAD' }))}>
                  <option value="BASICO">Básico</option>
                  <option value="BASICO_MAS_ANTIGUEDAD">Básico + Antigüedad</option>
                </select>
              </label>

              <label className="form-control">
                <div className="label">
                  <span className="label-text text-sm">% Cuota sindical</span>
                  <span className="label-text-alt text-base-content/40">SUETRA</span>
                </div>
                <input type="number" step="0.01" min="0" className="input input-bordered input-sm"
                  value={convenioForm.cuotaSindical}
                  onChange={(e) => setConvenioForm((f) => ({ ...f, cuotaSindical: e.target.value }))} />
              </label>

              <label className="form-control">
                <div className="label">
                  <span className="label-text text-sm">% Cuota solidaria</span>
                  <span className="label-text-alt text-base-content/40">Si aplica</span>
                </div>
                <input type="number" step="0.01" min="0" className="input input-bordered input-sm"
                  value={convenioForm.cuotaSolidaria}
                  onChange={(e) => setConvenioForm((f) => ({ ...f, cuotaSolidaria: e.target.value }))} />
              </label>

              {/* Tramos antigüedad */}
              <div className="col-span-2">
                <p className="text-sm font-medium text-base-content/70 mb-2">Tramos de antigüedad</p>
                <div className="space-y-2">
                  {convenioForm.tramos.map((t, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      <span className="text-base-content/50 w-24 text-right shrink-0">Desde año</span>
                      <input type="number" min="0" className="input input-bordered input-xs w-16 text-center font-mono"
                        value={t.aniosDesde}
                        onChange={(e) => setTramo(i, 'aniosDesde', e.target.value)} />
                      <span className="text-base-content/50">hasta</span>
                      <input type="number" min="1" placeholder="∞" className="input input-bordered input-xs w-16 text-center font-mono"
                        value={t.aniosHasta ?? ''}
                        onChange={(e) => setTramo(i, 'aniosHasta', e.target.value)} />
                      <span className="text-base-content/50">→</span>
                      <input type="number" step="0.1" min="0" className="input input-bordered input-xs w-20 font-mono"
                        value={t.porcentaje}
                        onChange={(e) => setTramo(i, 'porcentaje', e.target.value)} />
                      <span className="text-base-content/50">% / año</span>
                    </div>
                  ))}
                </div>
              </div>

              <label className="form-control col-span-2">
                <div className="label"><span className="label-text text-sm">Notas</span></div>
                <input type="text" className="input input-bordered input-sm"
                  value={convenioForm.notas}
                  onChange={(e) => setConvenioForm((f) => ({ ...f, notas: e.target.value }))}
                  placeholder="Ej: Paritaria agosto 2025" maxLength={255} />
              </label>
            </div>

            {convenioError && <p className="text-error text-sm mt-3">{convenioError}</p>}

            <div className="modal-action">
              <button onClick={() => setConvenioModal(false)} className="btn btn-ghost btn-sm">Cancelar</button>
              <button onClick={saveConvenio} disabled={convenioSaving} className="btn btn-primary btn-sm">
                {convenioSaving ? <span className="loading loading-spinner loading-xs" /> : 'Guardar versión'}
              </button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={() => setConvenioModal(false)} />
        </dialog>
      )}

      {/* ── Modal Parámetros AFIP ───────────────────────────────────────────── */}
      {paramModal && (
        <dialog className="modal modal-open">
          <div className="modal-box max-w-lg">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg">Nuevos parámetros previsionales</h3>
              <button onClick={() => setParamModal(false)} className="btn btn-ghost btn-sm btn-circle">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="form-control col-span-2">
                <div className="label"><span className="label-text text-sm">Vigente desde</span></div>
                <input ref={paramDesdeRef} type="date" className="input input-bordered input-sm"
                  value={paramForm.vigenciaDesde}
                  onChange={(e) => setParamForm((f) => ({ ...f, vigenciaDesde: e.target.value }))} />
              </label>

              <div className="col-span-2">
                <p className="text-xs font-semibold text-base-content/50 uppercase tracking-wider mb-2">Aportes empleado</p>
                <div className="grid grid-cols-3 gap-2">
                  <PctField label="Jubilación %" value={paramForm.jubilacionEmpleado} onChange={(v) => setParamForm((f) => ({ ...f, jubilacionEmpleado: v }))} />
                  <PctField label="INSSJP %" value={paramForm.inssjpEmpleado} onChange={(v) => setParamForm((f) => ({ ...f, inssjpEmpleado: v }))} />
                  <PctField label="Obra Social %" value={paramForm.obraSocialEmpleado} onChange={(v) => setParamForm((f) => ({ ...f, obraSocialEmpleado: v }))} />
                </div>
              </div>

              <div className="col-span-2">
                <p className="text-xs font-semibold text-base-content/50 uppercase tracking-wider mb-2">Contribuciones patronales</p>
                <div className="grid grid-cols-2 gap-2">
                  <PctField label="Jubilación %" value={paramForm.jubilacionPatronal} onChange={(v) => setParamForm((f) => ({ ...f, jubilacionPatronal: v }))} />
                  <PctField label="Asig. Familiares %" value={paramForm.asignacionesFamiliares} onChange={(v) => setParamForm((f) => ({ ...f, asignacionesFamiliares: v }))} />
                  <PctField label="Fondo Empleo %" value={paramForm.fondoDesempleo} onChange={(v) => setParamForm((f) => ({ ...f, fondoDesempleo: v }))} />
                  <PctField label="INSSJP %" value={paramForm.inssjpPatronal} onChange={(v) => setParamForm((f) => ({ ...f, inssjpPatronal: v }))} />
                  <PctField label="Obra Social %" value={paramForm.obraSocialPatronal} onChange={(v) => setParamForm((f) => ({ ...f, obraSocialPatronal: v }))} />
                </div>
              </div>

              <label className="form-control col-span-2">
                <div className="label">
                  <span className="label-text text-sm">Tope máximo imponible ($)</span>
                  <span className="label-text-alt text-base-content/40">Opcional</span>
                </div>
                <input type="number" step="1" min="0" className="input input-bordered input-sm"
                  value={paramForm.topeMaximoImponible}
                  onChange={(e) => setParamForm((f) => ({ ...f, topeMaximoImponible: e.target.value }))}
                  placeholder="Dejar vacío si no aplica" />
              </label>

              <label className="form-control col-span-2">
                <div className="label"><span className="label-text text-sm">Notas</span></div>
                <input type="text" className="input input-bordered input-sm"
                  value={paramForm.notas}
                  onChange={(e) => setParamForm((f) => ({ ...f, notas: e.target.value }))}
                  placeholder="Ej: RG AFIP 6234/2026" maxLength={255} />
              </label>
            </div>

            {paramError && <p className="text-error text-sm mt-3">{paramError}</p>}

            <div className="modal-action">
              <button onClick={() => setParamModal(false)} className="btn btn-ghost btn-sm">Cancelar</button>
              <button onClick={saveParam} disabled={paramSaving} className="btn btn-primary btn-sm">
                {paramSaving ? <span className="loading loading-spinner loading-xs" /> : 'Guardar parámetros'}
              </button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={() => setParamModal(false)} />
        </dialog>
      )}
    </div>
  )
}

// ── Sub-componentes ───────────────────────────────────────────────────────────

function StatCard({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="bg-base-300/50 rounded-lg p-3">
      <p className="text-xs text-base-content/50 mb-0.5">{label}</p>
      <p className="text-lg font-bold font-mono leading-tight">{value}</p>
      {unit && <p className="text-xs text-base-content/40 mt-0.5">{unit}</p>}
    </div>
  )
}

function PctField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="form-control">
      <div className="label py-0.5"><span className="label-text text-xs">{label}</span></div>
      <input type="number" step="0.01" min="0" max="100"
        className="input input-bordered input-xs font-mono"
        value={value}
        onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}
