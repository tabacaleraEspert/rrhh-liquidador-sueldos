import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service.js'
import { CreateConvenioVersionDto } from './dto/create-convenio-version.dto.js'
import { CreateParametroPrevisionalDto } from './dto/create-parametro-previsional.dto.js'

@Injectable()
export class ConfiguracionService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Convenio ──────────────────────────────────────────────────────────────

  findAllConvenios() {
    return this.prisma.convenioVersion.findMany({
      orderBy: { vigenciaDesde: 'desc' },
    })
  }

  async findConvenioVigente(fecha?: Date) {
    const hoy = fecha ?? new Date()
    return this.prisma.convenioVersion.findFirst({
      where: { vigenciaDesde: { lte: hoy } },
      orderBy: { vigenciaDesde: 'desc' },
    })
  }

  async createConvenioVersion(dto: CreateConvenioVersionDto) {
    return this.prisma.convenioVersion.create({
      data: {
        vigenciaDesde: new Date(dto.vigenciaDesde),
        divisor: dto.divisor ?? 200,
        porcentajePresentismo: dto.porcentajePresentismo,
        basePresentismo: dto.basePresentismo ?? 'BASICO',
        cuotaSindical: dto.cuotaSindical,
        cuotaSolidaria: dto.cuotaSolidaria ?? 0,
        tramosAntiguedad: dto.tramosAntiguedad as object,
        notas: dto.notas ?? null,
      },
    })
  }

  deleteConvenioVersion(id: string) {
    return this.prisma.convenioVersion.delete({ where: { id } })
  }

  // ── Parámetros previsionales ──────────────────────────────────────────────

  findAllParametros() {
    return this.prisma.parametroPrevisional.findMany({
      orderBy: { vigenciaDesde: 'desc' },
    })
  }

  async findParametroVigente(fecha?: Date) {
    const hoy = fecha ?? new Date()
    return this.prisma.parametroPrevisional.findFirst({
      where: { vigenciaDesde: { lte: hoy } },
      orderBy: { vigenciaDesde: 'desc' },
    })
  }

  async createParametroPrevisional(dto: CreateParametroPrevisionalDto) {
    return this.prisma.parametroPrevisional.create({
      data: {
        vigenciaDesde: new Date(dto.vigenciaDesde),
        jubilacionEmpleado: dto.jubilacionEmpleado,
        inssjpEmpleado: dto.inssjpEmpleado,
        obraSocialEmpleado: dto.obraSocialEmpleado,
        jubilacionPatronal: dto.jubilacionPatronal,
        asignacionesFamiliares: dto.asignacionesFamiliares,
        fondoDesempleo: dto.fondoDesempleo,
        inssjpPatronal: dto.inssjpPatronal,
        obraSocialPatronal: dto.obraSocialPatronal,
        topeMaximoImponible: dto.topeMaximoImponible ?? null,
        notas: dto.notas ?? null,
      },
    })
  }

  deleteParametroPrevisional(id: string) {
    return this.prisma.parametroPrevisional.delete({ where: { id } })
  }
}
