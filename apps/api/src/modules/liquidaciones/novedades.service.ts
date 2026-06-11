import { Injectable, Logger, NotFoundException } from '@nestjs/common'
import { TipoNovedad } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service.js'
import { HumandService } from '../humand/humand.service.js'
import { CreateNovedadDto, UpdateNovedadDto } from './dto/create-novedad.dto.js'
import { format } from 'date-fns'

// IDs de tipo de licencia en Humand (verificados en producción)
const HUMAND_POLICY_VACACIONES = 30371
const HUMAND_POLICY_LICENCIA_MEDICA = 30367
const HUMAND_POLICY_LICENCIA_ESPECIAL = 30368

@Injectable()
export class NovedadesService {
  private readonly logger = new Logger(NovedadesService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly humand: HumandService,
  ) {}

  async list(periodoId: string, empleadoId?: string) {
    return this.prisma.novedad.findMany({
      where: { periodoId, ...(empleadoId && { empleadoId }) },
      include: { empleado: { select: { nombre: true, apellido: true, legajo: true } } },
      orderBy: [{ empleado: { apellido: 'asc' } }, { tipo: 'asc' }],
    })
  }

  async create(periodoId: string, dto: CreateNovedadDto) {
    const periodo = await this.prisma.periodoLiquidacion.findUnique({ where: { id: periodoId } })
    if (!periodo) throw new NotFoundException(`Período ${periodoId} no encontrado`)

    const empleado = await this.prisma.empleado.findUnique({ where: { id: dto.empleadoId } })
    if (!empleado) throw new NotFoundException(`Empleado ${dto.empleadoId} no encontrado`)

    return this.prisma.novedad.create({
      data: {
        periodoId,
        empleadoId: dto.empleadoId,
        tipo: dto.tipo,
        descripcion: dto.descripcion,
        cantidad: dto.cantidad,
        importe: dto.importe,
        origen: 'MANUAL',
      },
      include: { empleado: { select: { nombre: true, apellido: true, legajo: true } } },
    })
  }

  async update(periodoId: string, novedadId: string, dto: UpdateNovedadDto) {
    const novedad = await this.prisma.novedad.findFirst({
      where: { id: novedadId, periodoId },
    })
    if (!novedad) throw new NotFoundException(`Novedad ${novedadId} no encontrada`)

    return this.prisma.novedad.update({
      where: { id: novedadId },
      data: {
        ...(dto.descripcion !== undefined && { descripcion: dto.descripcion }),
        ...(dto.cantidad !== undefined && { cantidad: dto.cantidad }),
        ...(dto.importe !== undefined && { importe: dto.importe }),
      },
      include: { empleado: { select: { nombre: true, apellido: true, legajo: true } } },
    })
  }

  async remove(periodoId: string, novedadId: string) {
    const novedad = await this.prisma.novedad.findFirst({
      where: { id: novedadId, periodoId },
    })
    if (!novedad) throw new NotFoundException(`Novedad ${novedadId} no encontrada`)
    await this.prisma.novedad.delete({ where: { id: novedadId } })
  }

  // ── Sync desde Humand time-off requests ────────────────────────────────────
  async syncHumand(periodoId: string): Promise<{ creadas: number; omitidas: number }> {
    const periodo = await this.prisma.periodoLiquidacion.findUnique({ where: { id: periodoId } })
    if (!periodo) throw new NotFoundException(`Período ${periodoId} no encontrado`)

    const desde = format(periodo.fechaDesde, 'yyyy-MM-dd')
    const hasta = format(periodo.fechaHasta, 'yyyy-MM-dd')

    this.logger.log(`Sincronizando novedades Humand para período ${desde} → ${hasta}`)

    let requests: any[] = []
    try {
      requests = await this.humand.getTimeOffRequests({ from: desde, to: hasta, status: 'APPROVED' })
    } catch (err) {
      this.logger.error(`Error obteniendo time-off de Humand: ${err}`)
      throw err
    }

    let creadas = 0
    let omitidas = 0

    for (const req of requests) {
      const tipoNovedad = this.mapHumandTipo(req.type) as TipoNovedad | null
      if (!tipoNovedad) { omitidas++; continue }

      // Buscar empleado por legajo (employeeInternalId en Humand)
      const empleado = await this.prisma.empleado.findFirst({
        where: { legajo: String(req.userId) },
      })
      if (!empleado) {
        this.logger.warn(`Empleado con userId ${req.userId} no encontrado en la DB`)
        omitidas++
        continue
      }

      // Evitar duplicados por referencia
      const refId = String(req.id)
      const existe = await this.prisma.novedad.findFirst({
        where: { periodoId, empleadoId: empleado.id, referencia: refId },
      })
      if (existe) { omitidas++; continue }

      await this.prisma.novedad.create({
        data: {
          periodoId,
          empleadoId: empleado.id,
          tipo: tipoNovedad,
          descripcion: `${req.type} (Humand #${req.id})`,
          cantidad: req.days,
          origen: 'HUMAND',
          referencia: refId,
        },
      })
      creadas++
    }

    await this.prisma.periodoLiquidacion.update({
      where: { id: periodoId },
      data: { novedadesHumandSyncedAt: new Date() },
    })

    this.logger.log(`Sync Humand: ${creadas} creadas, ${omitidas} omitidas`)
    return { creadas, omitidas }
  }

  private mapHumandTipo(tipoHumand: string): string | null {
    const t = tipoHumand?.toLowerCase() ?? ''
    if (t.includes('vacacion')) return 'VACACIONES'
    if (t.includes('enfermedad') || t.includes('médica') || t.includes('medica')) return 'LICENCIA_MEDICA'
    if (t.includes('estudio') || t.includes('especial') || t.includes('licencia')) return 'LICENCIA_ESPECIAL'
    return null
  }
}
