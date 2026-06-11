import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Layers, Pencil, Plus, Trash2, X } from 'lucide-react'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'

interface EscalaSalarial {
  id: string
  vigenciaDesde: string
  vigenciaHasta: string | null
  salarioBasico: string
}

interface Categoria {
  id: string
  codigo: string
  nombre: string
  descripcion: string | null
  activa: boolean
  escalaVigente: EscalaSalarial | null
  _count: { empleados: number }
}

const EMPTY_CAT = { codigo: '', nombre: '', descripcion: '', activa: true }
const EMPTY_ESCALA = { vigenciaDesde: '', vigenciaHasta: '', salarioBasico: '' }

function formatPesos(val: string | number) {
  const n = typeof val === 'string' ? parseFloat(val) : val
  return n.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function CategoriasPage() {
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [escalasMap, setEscalasMap] = useState<Record<string, EscalaSalarial[]>>({})
  const [loadingEscalas, setLoadingEscalas] = useState<string | null>(null)

  // Modal crear/editar categoría
  const [catModal, setCatModal] = useState(false)
  const [editingCat, setEditingCat] = useState<Categoria | null>(null)
  const [catForm, setCatForm] = useState(EMPTY_CAT)
  const [catSaving, setCatSaving] = useState(false)
  const [catError, setCatError] = useState('')

  // Modal agregar escala
  const [escalaModal, setEscalaModal] = useState<string | null>(null)
  const [escalaForm, setEscalaForm] = useState(EMPTY_ESCALA)
  const [escalaSaving, setEscalaSaving] = useState(false)
  const [escalaError, setEscalaError] = useState('')

  const catCodigoRef = useRef<HTMLInputElement>(null)
  const escalaDesdeRef = useRef<HTMLInputElement>(null)

  const fetchCategorias = async () => {
    setLoading(true)
    const res = await api.get<Categoria[]>('/categorias')
    setCategorias(res.data)
    setLoading(false)
  }

  useEffect(() => { fetchCategorias() }, [])

  const toggleExpand = async (id: string) => {
    if (expandedId === id) { setExpandedId(null); return }
    setExpandedId(id)
    if (!escalasMap[id]) {
      setLoadingEscalas(id)
      const res = await api.get<EscalaSalarial[]>(`/categorias/${id}/escalas`)
      setEscalasMap((prev) => ({ ...prev, [id]: res.data }))
      setLoadingEscalas(null)
    }
  }

  // ── Categoría CRUD ────────────────────────────────────────────────────────

  const openCreateCat = () => {
    setEditingCat(null)
    setCatForm(EMPTY_CAT)
    setCatError('')
    setCatModal(true)
    setTimeout(() => catCodigoRef.current?.focus(), 50)
  }

  const openEditCat = (cat: Categoria) => {
    setEditingCat(cat)
    setCatForm({ codigo: cat.codigo, nombre: cat.nombre, descripcion: cat.descripcion ?? '', activa: cat.activa })
    setCatError('')
    setCatModal(true)
    setTimeout(() => catCodigoRef.current?.focus(), 50)
  }

  const saveCat = async () => {
    if (!catForm.codigo.trim() || !catForm.nombre.trim()) {
      setCatError('Código y nombre son obligatorios')
      return
    }
    setCatSaving(true)
    setCatError('')
    try {
      if (editingCat) {
        await api.patch(`/categorias/${editingCat.id}`, catForm)
      } else {
        await api.post('/categorias', catForm)
      }
      setCatModal(false)
      await fetchCategorias()
    } catch (err: any) {
      setCatError(err.response?.data?.message ?? 'Error al guardar')
    } finally {
      setCatSaving(false)
    }
  }

  const toggleActiva = async (cat: Categoria) => {
    if (cat._count.empleados > 0 && cat.activa) {
      if (!confirm(`Esta categoría tiene ${cat._count.empleados} empleado(s) asignado(s). ¿Desactivar igual?`)) return
    }
    await api.patch(`/categorias/${cat.id}`, { activa: !cat.activa })
    await fetchCategorias()
  }

  // ── Escalas ───────────────────────────────────────────────────────────────

  const openAddEscala = (categoriaId: string) => {
    setEscalaModal(categoriaId)
    setEscalaForm(EMPTY_ESCALA)
    setEscalaError('')
    setTimeout(() => escalaDesdeRef.current?.focus(), 50)
  }

  const saveEscala = async () => {
    if (!escalaModal) return
    if (!escalaForm.vigenciaDesde || !escalaForm.salarioBasico) {
      setEscalaError('Vigencia desde y salario básico son obligatorios')
      return
    }
    setEscalaSaving(true)
    setEscalaError('')
    try {
      await api.post(`/categorias/${escalaModal}/escalas`, {
        vigenciaDesde: escalaForm.vigenciaDesde,
        vigenciaHasta: escalaForm.vigenciaHasta || undefined,
        salarioBasico: parseFloat(escalaForm.salarioBasico.replace(/\./g, '').replace(',', '.')),
      })
      // Refrescar escalas y categorias
      const [escRes] = await Promise.all([
        api.get<EscalaSalarial[]>(`/categorias/${escalaModal}/escalas`),
        fetchCategorias(),
      ])
      setEscalasMap((prev) => ({ ...prev, [escalaModal]: escRes.data }))
      setEscalaModal(null)
    } catch (err: any) {
      setEscalaError(err.response?.data?.message ?? 'Error al guardar')
    } finally {
      setEscalaSaving(false)
    }
  }

  const deleteEscala = async (categoriaId: string, escalaId: string) => {
    if (!confirm('¿Eliminar esta escala salarial?')) return
    await api.delete(`/categorias/${categoriaId}/escalas/${escalaId}`)
    const res = await api.get<EscalaSalarial[]>(`/categorias/${categoriaId}/escalas`)
    setEscalasMap((prev) => ({ ...prev, [categoriaId]: res.data }))
    await fetchCategorias()
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-base-content flex items-center gap-2">
            <Layers className="w-6 h-6 text-primary" />
            Categorías y Escalas
          </h1>
          <p className="text-xs text-base-content/40 mt-1">CCT 410/05 — SUETRA</p>
        </div>
        <button onClick={openCreateCat} className="btn btn-primary btn-sm gap-2">
          <Plus className="w-4 h-4" />
          Nueva Categoría
        </button>
      </div>

      {/* Table */}
      <div className="card bg-base-200 border border-base-300 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr className="border-base-300 bg-base-300/50">
                <th className="w-6" />
                <th className="text-base-content/60 font-medium">Código</th>
                <th className="text-base-content/60 font-medium">Nombre</th>
                <th className="text-base-content/60 font-medium">Salario vigente</th>
                <th className="text-base-content/60 font-medium">Vigencia desde</th>
                <th className="text-base-content/60 font-medium">Empleados</th>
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
              ) : categorias.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-base-content/40">
                    No hay categorías. Cree una o ejecute el seed.
                  </td>
                </tr>
              ) : (
                categorias.map((cat) => (
                  <>
                    <tr
                      key={cat.id}
                      className={cn(
                        'border-base-300 transition-colors cursor-pointer',
                        expandedId === cat.id ? 'bg-base-300/40' : 'hover:bg-base-300/30',
                      )}
                      onClick={() => toggleExpand(cat.id)}
                    >
                      <td className="pl-4">
                        {expandedId === cat.id
                          ? <ChevronDown className="w-3.5 h-3.5 text-base-content/40" />
                          : <ChevronRight className="w-3.5 h-3.5 text-base-content/40" />
                        }
                      </td>
                      <td>
                        <span className="badge badge-ghost font-mono">{cat.codigo}</span>
                      </td>
                      <td className="font-medium">
                        {cat.nombre}
                        {cat.descripcion && (
                          <span className="block text-xs text-base-content/40 font-normal">{cat.descripcion}</span>
                        )}
                      </td>
                      <td className="font-mono text-sm">
                        {cat.escalaVigente ? formatPesos(cat.escalaVigente.salarioBasico) : (
                          <span className="text-warning text-xs">Sin escala</span>
                        )}
                      </td>
                      <td className="text-sm text-base-content/60">
                        {cat.escalaVigente ? formatDate(cat.escalaVigente.vigenciaDesde) : '—'}
                      </td>
                      <td className="text-sm text-base-content/60">
                        {cat._count.empleados > 0
                          ? <span className="badge badge-ghost badge-sm">{cat._count.empleados}</span>
                          : <span className="text-base-content/30">—</span>
                        }
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => toggleActiva(cat)}
                          className={cn('badge badge-sm cursor-pointer border-0', cat.activa ? 'badge-success' : 'badge-error')}
                        >
                          {cat.activa ? 'Activa' : 'Inactiva'}
                        </button>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => openEditCat(cat)}
                          className="btn btn-ghost btn-xs"
                          title="Editar categoría"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>

                    {/* Escalas expandibles */}
                    {expandedId === cat.id && (
                      <tr key={`${cat.id}-escalas`} className="border-base-300 bg-base-300/20">
                        <td colSpan={8} className="p-0">
                          <div className="px-10 py-3 space-y-2">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-semibold text-base-content/50 uppercase tracking-wider">
                                Historial de escalas salariales
                              </span>
                              <button
                                onClick={() => openAddEscala(cat.id)}
                                className="btn btn-ghost btn-xs gap-1"
                              >
                                <Plus className="w-3 h-3" />
                                Agregar escala
                              </button>
                            </div>

                            {loadingEscalas === cat.id ? (
                              <div className="py-4 text-center">
                                <span className="loading loading-spinner loading-xs text-primary" />
                              </div>
                            ) : (escalasMap[cat.id] ?? []).length === 0 ? (
                              <p className="text-xs text-base-content/40 py-2">
                                Sin escalas cargadas. Agregue la primera.
                              </p>
                            ) : (
                              <table className="table table-xs w-full max-w-2xl">
                                <thead>
                                  <tr className="border-base-300">
                                    <th className="text-base-content/50 font-medium">Salario básico</th>
                                    <th className="text-base-content/50 font-medium">Vigente desde</th>
                                    <th className="text-base-content/50 font-medium">Vigente hasta</th>
                                    <th />
                                  </tr>
                                </thead>
                                <tbody>
                                  {(escalasMap[cat.id] ?? []).map((esc) => {
                                    const esVigente = !esc.vigenciaHasta || new Date(esc.vigenciaHasta) >= new Date()
                                    return (
                                      <tr key={esc.id} className="border-base-300">
                                        <td className="font-mono font-medium">
                                          {formatPesos(esc.salarioBasico)}
                                          {esVigente && (
                                            <span className="badge badge-success badge-xs ml-2">vigente</span>
                                          )}
                                        </td>
                                        <td className="text-base-content/60">{formatDate(esc.vigenciaDesde)}</td>
                                        <td className="text-base-content/60">
                                          {esc.vigenciaHasta ? formatDate(esc.vigenciaHasta) : (
                                            <span className="text-base-content/30">Abierta</span>
                                          )}
                                        </td>
                                        <td>
                                          <button
                                            onClick={() => deleteEscala(cat.id, esc.id)}
                                            className="btn btn-ghost btn-xs text-error/60 hover:text-error"
                                            title="Eliminar escala"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        </td>
                                      </tr>
                                    )
                                  })}
                                </tbody>
                              </table>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Categoría */}
      {catModal && (
        <dialog className="modal modal-open">
          <div className="modal-box max-w-md">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg">
                {editingCat ? 'Editar categoría' : 'Nueva categoría'}
              </h3>
              <button onClick={() => setCatModal(false)} className="btn btn-ghost btn-sm btn-circle">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Código</span></div>
                <input
                  ref={catCodigoRef}
                  type="text"
                  className="input input-bordered input-sm uppercase"
                  value={catForm.codigo}
                  onChange={(e) => setCatForm((f) => ({ ...f, codigo: e.target.value }))}
                  placeholder="Ej: 01, ADM, SUP"
                  maxLength={10}
                />
              </label>

              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Nombre</span></div>
                <input
                  type="text"
                  className="input input-bordered input-sm"
                  value={catForm.nombre}
                  onChange={(e) => setCatForm((f) => ({ ...f, nombre: e.target.value }))}
                  placeholder="Ej: Operario Calificado"
                  maxLength={100}
                />
              </label>

              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Descripción</span></div>
                <input
                  type="text"
                  className="input input-bordered input-sm"
                  value={catForm.descripcion}
                  onChange={(e) => setCatForm((f) => ({ ...f, descripcion: e.target.value }))}
                  placeholder="Opcional"
                  maxLength={255}
                />
              </label>

              <label className="flex items-center gap-3 cursor-pointer py-1">
                <input
                  type="checkbox"
                  className="toggle toggle-primary toggle-sm"
                  checked={catForm.activa}
                  onChange={(e) => setCatForm((f) => ({ ...f, activa: e.target.checked }))}
                />
                <span className="text-sm">Categoría activa</span>
              </label>

              {catError && (
                <p className="text-error text-sm">{catError}</p>
              )}
            </div>

            <div className="modal-action">
              <button onClick={() => setCatModal(false)} className="btn btn-ghost btn-sm">Cancelar</button>
              <button onClick={saveCat} disabled={catSaving} className="btn btn-primary btn-sm">
                {catSaving ? <span className="loading loading-spinner loading-xs" /> : 'Guardar'}
              </button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={() => setCatModal(false)} />
        </dialog>
      )}

      {/* Modal Escala */}
      {escalaModal && (
        <dialog className="modal modal-open">
          <div className="modal-box max-w-md">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg">Agregar escala salarial</h3>
              <button onClick={() => setEscalaModal(null)} className="btn btn-ghost btn-sm btn-circle">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-base-content/50 mb-4">
              Si existe una escala vigente sin fecha de cierre, se cerrará automáticamente el día anterior a la nueva vigencia.
            </p>

            <div className="space-y-3">
              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Salario básico ($)</span></div>
                <input
                  ref={escalaDesdeRef}
                  type="number"
                  step="0.01"
                  min="0"
                  className="input input-bordered input-sm"
                  value={escalaForm.salarioBasico}
                  onChange={(e) => setEscalaForm((f) => ({ ...f, salarioBasico: e.target.value }))}
                  placeholder="Ej: 950000"
                />
              </label>

              <label className="form-control">
                <div className="label"><span className="label-text text-sm">Vigente desde</span></div>
                <input
                  type="date"
                  className="input input-bordered input-sm"
                  value={escalaForm.vigenciaDesde}
                  onChange={(e) => setEscalaForm((f) => ({ ...f, vigenciaDesde: e.target.value }))}
                />
              </label>

              <label className="form-control">
                <div className="label">
                  <span className="label-text text-sm">Vigente hasta</span>
                  <span className="label-text-alt text-base-content/40">Opcional — dejar vacío si es abierta</span>
                </div>
                <input
                  type="date"
                  className="input input-bordered input-sm"
                  value={escalaForm.vigenciaHasta}
                  onChange={(e) => setEscalaForm((f) => ({ ...f, vigenciaHasta: e.target.value }))}
                />
              </label>

              {escalaError && (
                <p className="text-error text-sm">{escalaError}</p>
              )}
            </div>

            <div className="modal-action">
              <button onClick={() => setEscalaModal(null)} className="btn btn-ghost btn-sm">Cancelar</button>
              <button onClick={saveEscala} disabled={escalaSaving} className="btn btn-primary btn-sm">
                {escalaSaving ? <span className="loading loading-spinner loading-xs" /> : 'Guardar escala'}
              </button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={() => setEscalaModal(null)} />
        </dialog>
      )}
    </div>
  )
}
