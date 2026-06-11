import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service.js'
import { CalculadorService, ContextoCalculo, TramoAntiguedad } from './calculador.service.js'
import { Prisma } from '@prisma/client'
import { CreatePeriodoDto, TipoPeriodoDto } from './dto/create-periodo.dto.js'

@Injectable()
export class LiquidacionesService {
  private readonly logger = new Logger(LiquidacionesService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly calculador: CalculadorService,
  ) {}

  // ── Períodos ────────────────────────────────────────────────────────────────

  async listPeriodos() {
    return this.prisma.periodoLiquidacion.findMany({
      orderBy: [{ anio: 'desc' }, { mes: 'desc' }],
      include: {
        _count: { select: { liquidaciones: true } },
      },
    })
  }

  async createPeriodo(dto: CreatePeriodoDto) {
    const tipo = dto.tipo ?? this.inferirTipo(dto.mes)

    const existing = await this.prisma.periodoLiquidacion.findUnique({
      where: { anio_mes_tipo: { anio: dto.anio, mes: dto.mes, tipo } },
    })
    if (existing) {
      throw new BadRequestException(`Ya existe un período ${tipo} para ${dto.mes}/${dto.anio}`)
    }

    return this.prisma.periodoLiquidacion.create({
      data: {
        anio: dto.anio,
        mes: dto.mes,
        tipo,
        fechaDesde: new Date(dto.fechaDesde),
        fechaHasta: new Date(dto.fechaHasta),
      },
    })
  }

  async getPeriodo(id: string) {
    const periodo = await this.prisma.periodoLiquidacion.findUnique({
      where: { id },
      include: {
        liquidaciones: {
          include: {
            empleado: { include: { categoria: true } },
            items: { orderBy: { orden: 'asc' } },
            recibo: { select: { generadoEn: true } },
          },
          orderBy: { empleado: { apellido: 'asc' } },
        },
        _count: { select: { novedades: true } },
      },
    })
    if (!periodo) throw new NotFoundException(`Período ${id} no encontrado`)
    return periodo
  }

  // ── Cálculo masivo ──────────────────────────────────────────────────────────

  async calcularPeriodo(periodoId: string) {
    const periodo = await this.prisma.periodoLiquidacion.findUnique({
      where: { id: periodoId },
    })
    if (!periodo) throw new NotFoundException(`Período ${periodoId} no encontrado`)
    if (periodo.estado === 'CERRADO') {
      throw new BadRequestException('El período está cerrado y no se puede recalcular')
    }

    await this.prisma.periodoLiquidacion.update({
      where: { id: periodoId },
      data: { estado: 'EN_PROCESO' },
    })

    const empleados = await this.prisma.empleado.findMany({
      where: { activo: true },
      include: { categoria: { include: { escalas: { orderBy: { vigenciaDesde: 'desc' } } } } },
    })

    const results = { ok: 0, errors: 0, total: empleados.length }

    for (const empleado of empleados) {
      try {
        await this.calcularLiquidacion(periodoId, empleado.id, periodo.fechaHasta, periodo.tipo as TipoPeriodoDto, periodo.anio)
        results.ok++
      } catch (err) {
        this.logger.warn(`Error calculando empleado ${empleado.id}: ${err}`)
        results.errors++
      }
    }

    this.logger.log(`Período ${periodoId}: ${results.ok} ok, ${results.errors} errores`)
    return results
  }

  async recalcularEmpleado(periodoId: string, empleadoId: string) {
    const periodo = await this.prisma.periodoLiquidacion.findUnique({ where: { id: periodoId } })
    if (!periodo) throw new NotFoundException(`Período ${periodoId} no encontrado`)
    if (periodo.estado === 'CERRADO') {
      throw new BadRequestException('El período está cerrado')
    }
    await this.calcularLiquidacion(periodoId, empleadoId, periodo.fechaHasta, periodo.tipo as TipoPeriodoDto, periodo.anio)
    return this.prisma.liquidacion.findUnique({
      where: { periodoId_empleadoId: { periodoId, empleadoId } },
      include: { items: { orderBy: { orden: 'asc' } } },
    })
  }

  async deletePeriodo(periodoId: string) {
    const periodo = await this.prisma.periodoLiquidacion.findUnique({ where: { id: periodoId } })
    if (!periodo) throw new NotFoundException(`Período ${periodoId} no encontrado`)
    if (periodo.estado !== 'BORRADOR') {
      throw new BadRequestException('Solo se pueden eliminar períodos en estado BORRADOR')
    }

    await this.prisma.periodoLiquidacion.delete({ where: { id: periodoId } })
    return { deleted: true, id: periodoId }
  }

  async cerrarPeriodo(periodoId: string) {
    const periodo = await this.prisma.periodoLiquidacion.findUnique({ where: { id: periodoId } })
    if (!periodo) throw new NotFoundException(`Período ${periodoId} no encontrado`)
    if (periodo.estado === 'CERRADO') {
      throw new BadRequestException('El período ya está cerrado')
    }

    return this.prisma.periodoLiquidacion.update({
      where: { id: periodoId },
      data: { estado: 'CERRADO', cerradoEn: new Date() },
    })
  }

  // ── Lógica de cálculo individual ─────────────────────────────────────────────

  private async calcularLiquidacion(
    periodoId: string,
    empleadoId: string,
    fechaCorte: Date,
    tipoPeriodo: TipoPeriodoDto,
    anio: number,
  ) {
    const empleado = await this.prisma.empleado.findUnique({
      where: { id: empleadoId },
      include: { categoria: true },
    })
    if (!empleado) throw new NotFoundException(`Empleado ${empleadoId} no encontrado`)

    const escala = empleado.categoriaId
      ? await this.prisma.escalaSalarial.findFirst({
          where: {
            categoriaId: empleado.categoriaId,
            vigenciaDesde: { lte: fechaCorte },
            OR: [{ vigenciaHasta: null }, { vigenciaHasta: { gte: fechaCorte } }],
          },
          orderBy: { vigenciaDesde: 'desc' },
        })
      : null

    const convenioRaw = await this.prisma.convenioVersion.findFirst({
      where: { vigenciaDesde: { lte: fechaCorte } },
      orderBy: { vigenciaDesde: 'desc' },
    })
    if (!convenioRaw) throw new BadRequestException('No hay convenio vigente configurado')

    const parametrosRaw = await this.prisma.parametroPrevisional.findFirst({
      where: { vigenciaDesde: { lte: fechaCorte } },
      orderBy: { vigenciaDesde: 'desc' },
    })
    if (!parametrosRaw) throw new BadRequestException('No hay parámetros previsionales configurados')

    const novedadesRaw = await this.prisma.novedad.findMany({
      where: { periodoId, empleadoId },
    })

    // ── SAC: calcular mejorRemuneracion y días trabajados ──────────────────────
    let sacDatos: ContextoCalculo['sacDatos']
    if (tipoPeriodo === TipoPeriodoDto.SAC_JUNIO || tipoPeriodo === TipoPeriodoDto.SAC_DICIEMBRE) {
      const tipoSAC = tipoPeriodo as 'SAC_JUNIO' | 'SAC_DICIEMBRE'
      const { inicio, fin } = CalculadorService.getRangoSemestre(anio, tipoSAC)
      const diasSemestre = CalculadorService.getDiasSemestre(anio, tipoSAC)

      const liquidacionesSemestre = await this.prisma.liquidacion.findMany({
        where: {
          empleadoId,
          estado: { in: ['CALCULADO', 'CERRADO'] },
          periodo: {
            anio,
            tipo: 'MENSUAL',
            fechaHasta: { gte: inicio, lte: fin },
          },
        },
        select: { totalHaberes: true },
      })

      if (liquidacionesSemestre.length === 0) {
        this.logger.warn(
          `SAC: empleado ${empleadoId} no tiene liquidaciones mensuales en el semestre ${anio}/${tipoSAC}`,
        )
      }

      const mejorRemuneracion =
        liquidacionesSemestre.length > 0
          ? liquidacionesSemestre.reduce(
              (max, liq) => (liq.totalHaberes.gt(max) ? liq.totalHaberes : max),
              new Prisma.Decimal(0),
            )
          : new Prisma.Decimal(0)

      const novedadesSemestre = await this.prisma.novedad.findMany({
        where: {
          empleadoId,
          periodo: { anio, tipo: 'MENSUAL', fechaHasta: { gte: inicio, lte: fin } },
          tipo: { in: ['AUSENCIA_INJUSTIFICADA', 'SUSPENSION'] },
        },
        select: { tipo: true, cantidad: true },
      })

      const diasTrabajados = CalculadorService.calcularDiasTrabajados(
        empleado.fechaIngreso,
        inicio,
        fin,
        novedadesSemestre,
      )

      sacDatos = {
        mejorRemuneracion,
        diasTrabajados,
        diasSemestre,
        semestre: tipoSAC === 'SAC_JUNIO' ? '1er' : '2do',
      }
    }

    const ctx: ContextoCalculo = {
      empleado: {
        id: empleado.id,
        fechaIngreso: empleado.fechaIngreso,
        cuil: empleado.cuil,
        nombre: empleado.nombre,
        apellido: empleado.apellido,
        categoria: empleado.categoria
          ? { codigo: empleado.categoria.codigo, nombre: empleado.categoria.nombre }
          : null,
      },
      escala: escala
        ? { id: escala.id, salarioBasico: escala.salarioBasico, vigenciaDesde: escala.vigenciaDesde }
        : null,
      convenio: {
        id: convenioRaw.id,
        divisor: convenioRaw.divisor,
        porcentajePresentismo: convenioRaw.porcentajePresentismo,
        basePresentismo: convenioRaw.basePresentismo,
        cuotaSindical: convenioRaw.cuotaSindical,
        cuotaSolidaria: convenioRaw.cuotaSolidaria,
        tramosAntiguedad: convenioRaw.tramosAntiguedad as unknown as TramoAntiguedad[],
      },
      parametros: {
        id: parametrosRaw.id,
        jubilacionEmpleado: parametrosRaw.jubilacionEmpleado,
        inssjpEmpleado: parametrosRaw.inssjpEmpleado,
        obraSocialEmpleado: parametrosRaw.obraSocialEmpleado,
        jubilacionPatronal: parametrosRaw.jubilacionPatronal,
        asignacionesFamiliares: parametrosRaw.asignacionesFamiliares,
        fondoDesempleo: parametrosRaw.fondoDesempleo,
        inssjpPatronal: parametrosRaw.inssjpPatronal,
        obraSocialPatronal: parametrosRaw.obraSocialPatronal,
        topeMaximoImponible: parametrosRaw.topeMaximoImponible,
      },
      novedades: novedadesRaw.map((n) => ({
        tipo: n.tipo,
        cantidad: n.cantidad,
        importe: n.importe,
        descripcion: n.descripcion,
      })),
      fechaCorte,
      tipoPeriodo,
      sacDatos,
    }

    const resultado = this.calculador.calcular(ctx)

    // Upsert liquidacion + items
    const existing = await this.prisma.liquidacion.findUnique({
      where: { periodoId_empleadoId: { periodoId, empleadoId } },
    })

    if (existing) {
      await this.prisma.liquidacionItem.deleteMany({ where: { liquidacionId: existing.id } })
      await this.prisma.liquidacion.update({
        where: { id: existing.id },
        data: {
          estado: 'CALCULADO',
          totalHaberes: resultado.totalHaberes,
          totalDeducciones: resultado.totalDeducciones,
          totalContribPatronal: resultado.totalContribPatronal,
          neto: resultado.neto,
          snapshotConvenio: resultado.snapshotConvenio,
          snapshotParametros: resultado.snapshotParametros,
          snapshotEscala: resultado.snapshotEscala ?? undefined,
          calculadoEn: new Date(),
          items: {
            create: resultado.items.map((item) => ({
              codigo: item.codigo,
              descripcion: item.descripcion,
              tipo: item.tipo,
              cantidad: item.cantidad,
              valorUnitario: item.valorUnitario,
              importe: item.importe,
              orden: item.orden,
            })),
          },
        },
      })
    } else {
      await this.prisma.liquidacion.create({
        data: {
          periodoId,
          empleadoId,
          estado: 'CALCULADO',
          totalHaberes: resultado.totalHaberes,
          totalDeducciones: resultado.totalDeducciones,
          totalContribPatronal: resultado.totalContribPatronal,
          neto: resultado.neto,
          snapshotConvenio: resultado.snapshotConvenio,
          snapshotParametros: resultado.snapshotParametros,
          snapshotEscala: resultado.snapshotEscala ?? undefined,
          calculadoEn: new Date(),
          items: {
            create: resultado.items.map((item) => ({
              codigo: item.codigo,
              descripcion: item.descripcion,
              tipo: item.tipo,
              cantidad: item.cantidad,
              valorUnitario: item.valorUnitario,
              importe: item.importe,
              orden: item.orden,
            })),
          },
        },
      })
    }
  }

  private inferirTipo(mes: number): TipoPeriodoDto {
    if (mes === 6) return TipoPeriodoDto.SAC_JUNIO
    if (mes === 12) return TipoPeriodoDto.SAC_DICIEMBRE
    return TipoPeriodoDto.MENSUAL
  }
}
