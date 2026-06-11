import { Injectable, Logger, NotFoundException } from '@nestjs/common'
import { format } from 'date-fns'
import { PrismaService } from '../prisma/prisma.service.js'
import { HumandService } from '../humand/humand.service.js'
import { getField, getSegmentation } from '../humand/humand.types.js'
import { UpdateEmpleadoDto } from './dto/update-empleado.dto.js'

@Injectable()
export class EmpleadosService {
  private readonly logger = new Logger(EmpleadosService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly humand: HumandService,
  ) {}

  async findAll(params?: { activo?: boolean; sector?: string; search?: string }) {
    return this.prisma.empleado.findMany({
      where: {
        ...(params?.activo !== undefined && { activo: params.activo }),
        ...(params?.sector && { sector: params.sector }),
        ...(params?.search && {
          OR: [
            { nombre: { contains: params.search, mode: 'insensitive' } },
            { apellido: { contains: params.search, mode: 'insensitive' } },
            { legajo: { contains: params.search, mode: 'insensitive' } },
            { dni: { contains: params.search } },
          ],
        }),
      },
      include: { categoria: true },
      orderBy: [{ apellido: 'asc' }, { nombre: 'asc' }],
    })
  }

  async findOne(id: string) {
    return this.prisma.empleado.findUniqueOrThrow({
      where: { id },
      include: {
        categoria: {
          include: {
            escalas: {
              where: { vigenciaHasta: null },
              take: 1,
            },
          },
        },
        _count: {
          select: { liquidaciones: true, novedades: true },
        },
      },
    })
  }

  // Nombres de campos custom en Humand — ajustar si difieren en la instancia de Espert
  private static readonly FIELD_LEGAJO = 'legajo'
  private static readonly FIELD_CUIL_CODE = 'cuil'   // código 3 dígitos (ej: "207")
  private static readonly SEG_SECTOR = 'sector'
  private static readonly SEG_TURNO = 'turno'
  private static readonly SEG_OBRA_SOCIAL = 'obra social'
  private static readonly SEG_JERARQUIA = 'jerarquía'
  private static readonly SEG_LICENCIAS = 'licencias'
  private static readonly SEG_CATEGORIA = 'categoría' // confirmar si existe este grupo en Humand

  private buildCuil(dni: string, cuilCode: string): string | null {
    const code = String(cuilCode).trim()
    if (code.length !== 3) return null
    return `${code.slice(0, 2)}${dni.padStart(8, '0')}${code.slice(2)}`
  }

  // Extrae el número de días del string de Humand (ej: "Vacaciones 14 dias" → 14)
  private parseDiasVacaciones(raw: string | null): number | null {
    if (!raw) return null
    const match = raw.match(/\d+/)
    return match ? parseInt(match[0], 10) : null
  }

  async syncFromHumand(): Promise<{ created: number; updated: number; total: number; sinCuil: number; sinCategoria: number }> {
    this.logger.log('Iniciando sync desde Humand...')
    const humandUsers = await this.humand.getAllUsers()

    // Log de todos los grupos de segmentación únicos para detectar campos disponibles
    const gruposUnicos = new Set<string>()
    const fieldsUnicos = new Set<string>()
    for (const u of humandUsers) {
      u.segmentations?.forEach((s) => gruposUnicos.add(s.group))
      u.fields?.forEach((f) => fieldsUnicos.add(f.name))
    }
    this.logger.log(`Humand segmentation groups: ${[...gruposUnicos].sort().join(', ')}`)
    this.logger.log(`Humand custom fields: ${[...fieldsUnicos].sort().join(', ')}`)

    let created = 0
    let updated = 0
    let sinCuil = 0
    let sinCategoria = 0

    for (const user of humandUsers) {
      // CUIL: Humand devuelve 3 chars (prefijo 2 dígitos + dígito verificador)
      const cuilCode = getField(user, EmpleadosService.FIELD_CUIL_CODE)
      const dni = user.employeeInternalId ?? `dni-${user.id}`
      const cuil = cuilCode ? this.buildCuil(dni, cuilCode) : null
      if (!cuil) sinCuil++

      // Obra Social: viene en segmentations, con fallback a fields por compatibilidad
      const obraSocial =
        getSegmentation(user, EmpleadosService.SEG_OBRA_SOCIAL) ??
        getField(user, EmpleadosService.SEG_OBRA_SOCIAL)

      // Categoría: intentar con grupo 'categoría', fallback a 'jerarquía' (nombre real en Humand Espert)
      const categoriaNombre =
        getSegmentation(user, EmpleadosService.SEG_CATEGORIA) ??
        getSegmentation(user, EmpleadosService.SEG_JERARQUIA)
      let categoriaId: string | null = null
      if (categoriaNombre) {
        const cat = await this.prisma.categoria.findFirst({
          where: { nombre: { contains: categoriaNombre, mode: 'insensitive' } },
        })
        categoriaId = cat?.id ?? null
      }
      if (!categoriaId) {
        const defaultCat = await this.prisma.categoria.findFirst({
          where: { codigo: '01' },
        })
        categoriaId = defaultCat?.id ?? null
        sinCategoria++
      }

      const data = {
        nombre: user.firstName,
        apellido: user.lastName,
        email: user.email ?? null,
        dni,
        cuil,
        legajo: getField(user, EmpleadosService.FIELD_LEGAJO)
          ? String(getField(user, EmpleadosService.FIELD_LEGAJO))
          : (user.employeeInternalId ?? String(user.id)),
        sector:          getSegmentation(user, EmpleadosService.SEG_SECTOR),
        cargo:           user.position ?? null,
        turno:           getSegmentation(user, EmpleadosService.SEG_TURNO),
        jerarquia:       getSegmentation(user, EmpleadosService.SEG_JERARQUIA),
        obraSocial,
        categoriaId,
        fechaIngreso:    user.hiringDate ? new Date(user.hiringDate) : new Date(),
        fechaEgreso:     user.terminationDate ? new Date(user.terminationDate) : null,
        activo:          user.status === 'ACTIVE',
        fechaNacimiento: user.birthdate ? new Date(user.birthdate) : null,
        telefono:        user.phoneNumber ?? null,
        foto:            user.profileImage ?? null,
        diasVacaciones:  this.parseDiasVacaciones(getSegmentation(user, EmpleadosService.SEG_LICENCIAS)),
        humandFields:        (user.fields ?? []) as object[],
        humandSegmentations: (user.segmentations ?? []) as object[],
        humandSyncedAt:  new Date(),
      }

      const existing = await this.prisma.empleado.findUnique({
        where: { humandId: String(user.id) },
      })

      if (existing) {
        await this.prisma.empleado.update({ where: { id: existing.id }, data })
        updated++
      } else {
        await this.prisma.empleado.create({ data: { ...data, humandId: String(user.id) } })
        created++
      }
    }

    this.logger.log(`Sync completado: ${created} creados, ${updated} actualizados, ${sinCuil} sin CUIL, ${sinCategoria} sin categoría`)
    return { created, updated, total: humandUsers.length, sinCuil, sinCategoria }
  }

  async update(id: string, dto: UpdateEmpleadoDto) {
    const exists = await this.prisma.empleado.findUnique({ where: { id } })
    if (!exists) throw new NotFoundException(`Empleado ${id} no encontrado`)

    const data: Record<string, unknown> = {}
    if (dto.categoriaId !== undefined) data.categoriaId = dto.categoriaId || null
    if (dto.cuil !== undefined) data.cuil = dto.cuil ? dto.cuil.replace(/-/g, '') : null
    if (dto.obraSocial !== undefined) data.obraSocial = dto.obraSocial || null
    if (dto.nroAfiliado !== undefined) data.nroAfiliado = dto.nroAfiliado || null
    if (dto.cargo !== undefined) data.cargo = dto.cargo || null
    if (dto.turno !== undefined) data.turno = dto.turno || null
    if (dto.sector !== undefined) data.sector = dto.sector || null
    if (dto.fechaIngreso !== undefined) data.fechaIngreso = new Date(dto.fechaIngreso)
    if (dto.fechaEgreso !== undefined) data.fechaEgreso = dto.fechaEgreso ? new Date(dto.fechaEgreso) : null
    if (dto.activo !== undefined) data.activo = dto.activo
    if (dto.fechaNacimiento !== undefined) data.fechaNacimiento = dto.fechaNacimiento ? new Date(dto.fechaNacimiento) : null
    if (dto.telefono !== undefined) data.telefono = dto.telefono || null
    if (dto.foto !== undefined) data.foto = dto.foto || null
    if (dto.jerarquia !== undefined) data.jerarquia = dto.jerarquia || null
    if (dto.diasVacaciones !== undefined) data.diasVacaciones = dto.diasVacaciones ?? null

    return this.prisma.empleado.update({
      where: { id },
      data,
      include: { categoria: true },
    })
  }

  async getSectores(): Promise<string[]> {
    const result = await this.prisma.empleado.findMany({
      where: { sector: { not: null }, activo: true },
      select: { sector: true },
      distinct: ['sector'],
      orderBy: { sector: 'asc' },
    })
    return result.map((r) => r.sector!).filter(Boolean)
  }

  // ── C1: Novedades del empleado ─────────────────────────────────────────────

  async getNovedades(id: string, periodoId?: string) {
    const exists = await this.prisma.empleado.findUnique({ where: { id } })
    if (!exists) throw new NotFoundException(`Empleado ${id} no encontrado`)

    return this.prisma.novedad.findMany({
      where: { empleadoId: id, ...(periodoId && { periodoId }) },
      include: {
        periodo: { select: { anio: true, mes: true, fechaDesde: true, fechaHasta: true } },
      },
      orderBy: [{ periodo: { fechaDesde: 'desc' } }, { tipo: 'asc' }],
    })
  }

  // ── C2: Asistencia del empleado (tiempo real desde Humand) ─────────────────

  async getAsistencia(id: string, periodoId?: string) {
    const empleado = await this.prisma.empleado.findUnique({ where: { id } })
    if (!empleado) throw new NotFoundException(`Empleado ${id} no encontrado`)

    // El DNI debe ser numérico; si es el fallback "dni-XXXX" el empleado no tiene DNI real en Humand
    if (!empleado.dni || !/^\d+$/.test(empleado.dni)) {
      return { rows: [], diasFichados: 0, diasHabiles: 0, sinHumandId: true }
    }

    let fechaDesde: Date
    let fechaHasta: Date

    if (periodoId) {
      const periodo = await this.prisma.periodoLiquidacion.findUnique({ where: { id: periodoId } })
      if (!periodo) throw new NotFoundException(`Período ${periodoId} no encontrado`)
      fechaDesde = periodo.fechaDesde
      fechaHasta = periodo.fechaHasta
    } else {
      fechaHasta = new Date()
      fechaDesde = new Date()
      fechaDesde.setDate(fechaDesde.getDate() - 30)
    }

    const startDate = format(fechaDesde, 'yyyy-MM-dd')
    const endDate = format(fechaHasta, 'yyyy-MM-dd')

    let rawEntries: import('../humand/humand.types.js').HumandTimeTrackingEntry[] = []
    try {
      rawEntries = await this.humand.getTimeTrackingEntries({
        employeeId: empleado.dni,
        startDate,
        endDate,
      })
    } catch (err) {
      this.logger.error(`Error obteniendo asistencia de Humand para empleado ${id}: ${err}`)
      throw err
    }

    const feriados = await this.prisma.feriado.findMany({
      where: { fecha: { gte: fechaDesde, lte: fechaHasta } },
      select: { fecha: true },
    })
    const feriadoSet = new Set(feriados.map((f) => format(f.fecha, 'yyyy-MM-dd')))

    // Agrupar pares START/END por referenceDate
    const dayMap = new Map<string, { start?: string; end?: string }>()
    for (const e of rawEntries) {
      const d = e.referenceDate?.slice(0, 10)
      if (!d) continue
      const day = dayMap.get(d) ?? {}
      if (e.type === 'START') day.start = e.time
      else if (e.type === 'END') day.end = e.time
      dayMap.set(d, day)
    }

    const rows: Array<{
      fecha: string
      checkIn: string | null
      checkOut: string | null
      horasMinutos: string | null
      estado: 'normal' | 'sin_fichaje' | 'feriado' | 'fin_semana'
    }> = []

    const cur = new Date(fechaDesde)
    cur.setHours(12, 0, 0, 0)
    const end = new Date(fechaHasta)
    end.setHours(12, 0, 0, 0)

    while (cur <= end) {
      const dateStr = format(cur, 'yyyy-MM-dd')
      const dow = cur.getDay()
      const isWeekend = dow === 0 || dow === 6
      const isFeriado = feriadoSet.has(dateStr)
      const day = dayMap.get(dateStr)

      let estado: 'normal' | 'sin_fichaje' | 'feriado' | 'fin_semana'
      if (isWeekend) estado = 'fin_semana'
      else if (isFeriado) estado = 'feriado'
      else if (!day?.start) estado = 'sin_fichaje'
      else estado = 'normal'

      let horasMinutos: string | null = null
      if (day?.start && day?.end) {
        const mins = Math.round((new Date(day.end).getTime() - new Date(day.start).getTime()) / 60_000)
        const h = Math.floor(mins / 60)
        const m = mins % 60
        horasMinutos = m > 0 ? `${h}h ${m}m` : `${h}h`
      }

      rows.push({
        fecha: dateStr,
        checkIn: day?.start ? this.toArTime(day.start) : null,
        checkOut: day?.end ? this.toArTime(day.end) : null,
        horasMinutos,
        estado,
      })

      cur.setDate(cur.getDate() + 1)
    }

    const diasHabiles = rows.filter((r) => r.estado !== 'fin_semana').length
    const diasFichados = rows.filter((r) => r.estado === 'normal').length

    return { rows, diasFichados, diasHabiles, sinHumandId: false }
  }

  private toArTime(iso: string): string {
    try {
      return new Date(iso).toLocaleTimeString('es-AR', {
        timeZone: 'America/Argentina/Buenos_Aires',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
    } catch {
      return iso
    }
  }
}
