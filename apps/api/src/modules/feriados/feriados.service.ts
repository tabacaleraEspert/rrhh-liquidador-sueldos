import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { TipoFeriado } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service.js'
import { CreateFeriadoDto } from './dto/create-feriado.dto.js'

// Feriados nacionales de Argentina por año
// Fuente: Decreto PEN / Ministerio del Interior
const FERIADOS_NACIONALES: Record<number, { fecha: string; nombre: string }[]> = {
  2025: [
    { fecha: '2025-01-01', nombre: 'Año Nuevo' },
    { fecha: '2025-03-03', nombre: 'Carnaval' },
    { fecha: '2025-03-04', nombre: 'Carnaval' },
    { fecha: '2025-03-24', nombre: 'Día Nacional de la Memoria por la Verdad y la Justicia' },
    { fecha: '2025-04-02', nombre: 'Día del Veterano y de los Caídos en Malvinas' },
    { fecha: '2025-04-18', nombre: 'Viernes Santo' },
    { fecha: '2025-05-01', nombre: 'Día del Trabajador' },
    { fecha: '2025-05-25', nombre: 'Día de la Revolución de Mayo' },
    { fecha: '2025-06-20', nombre: 'Paso a la Inmortalidad del Gral. Manuel Belgrano' },
    { fecha: '2025-07-09', nombre: 'Día de la Independencia' },
    { fecha: '2025-08-18', nombre: 'Paso a la Inmortalidad del Gral. José de San Martín' },
    { fecha: '2025-10-12', nombre: 'Día del Respeto a la Diversidad Cultural' },
    { fecha: '2025-11-20', nombre: 'Día de la Soberanía Nacional' },
    { fecha: '2025-12-08', nombre: 'Inmaculada Concepción de María' },
    { fecha: '2025-12-25', nombre: 'Navidad' },
  ],
  2026: [
    { fecha: '2026-01-01', nombre: 'Año Nuevo' },
    { fecha: '2026-02-16', nombre: 'Carnaval' },
    { fecha: '2026-02-17', nombre: 'Carnaval' },
    { fecha: '2026-03-24', nombre: 'Día Nacional de la Memoria por la Verdad y la Justicia' },
    { fecha: '2026-04-02', nombre: 'Día del Veterano y de los Caídos en Malvinas' },
    { fecha: '2026-04-03', nombre: 'Viernes Santo' },
    { fecha: '2026-05-01', nombre: 'Día del Trabajador' },
    { fecha: '2026-05-25', nombre: 'Día de la Revolución de Mayo' },
    { fecha: '2026-06-20', nombre: 'Paso a la Inmortalidad del Gral. Manuel Belgrano' },
    { fecha: '2026-07-09', nombre: 'Día de la Independencia' },
    { fecha: '2026-08-17', nombre: 'Paso a la Inmortalidad del Gral. José de San Martín' },
    { fecha: '2026-10-12', nombre: 'Día del Respeto a la Diversidad Cultural' },
    { fecha: '2026-11-20', nombre: 'Día de la Soberanía Nacional' },
    { fecha: '2026-12-08', nombre: 'Inmaculada Concepción de María' },
    { fecha: '2026-12-25', nombre: 'Navidad' },
  ],
}

@Injectable()
export class FeriadosService {
  constructor(private readonly prisma: PrismaService) {}

  async findByAnio(anio: number) {
    const desde = new Date(`${anio}-01-01`)
    const hasta = new Date(`${anio}-12-31`)
    return this.prisma.feriado.findMany({
      where: { fecha: { gte: desde, lte: hasta } },
      orderBy: { fecha: 'asc' },
    })
  }

  async create(dto: CreateFeriadoDto) {
    const fecha = new Date(dto.fecha)
    const existe = await this.prisma.feriado.findUnique({ where: { fecha } })
    if (existe) throw new ConflictException(`Ya existe un feriado en la fecha ${dto.fecha}`)

    return this.prisma.feriado.create({
      data: {
        fecha,
        nombre: dto.nombre,
        tipo: (dto.tipo as TipoFeriado) ?? TipoFeriado.NACIONAL,
      },
    })
  }

  async createBulk(dtos: CreateFeriadoDto[]): Promise<{ creados: number; omitidos: number }> {
    let creados = 0
    let omitidos = 0

    for (const dto of dtos) {
      const fecha = new Date(dto.fecha)
      const existe = await this.prisma.feriado.findUnique({ where: { fecha } })
      if (existe) { omitidos++; continue }

      await this.prisma.feriado.create({
        data: { fecha, nombre: dto.nombre, tipo: (dto.tipo as TipoFeriado) ?? TipoFeriado.NACIONAL },
      })
      creados++
    }

    return { creados, omitidos }
  }

  async seedAnio(anio: number): Promise<{ creados: number; omitidos: number }> {
    const feriados = FERIADOS_NACIONALES[anio]
    if (!feriados) {
      return this.createBulk([])
    }
    return this.createBulk(
      feriados.map((f) => ({ fecha: f.fecha, nombre: f.nombre, tipo: 'NACIONAL' as any })),
    )
  }

  async remove(id: string) {
    const feriado = await this.prisma.feriado.findUnique({ where: { id } })
    if (!feriado) throw new NotFoundException(`Feriado ${id} no encontrado`)
    return this.prisma.feriado.delete({ where: { id } })
  }

  async getAniosDisponibles(): Promise<number[]> {
    const result = await this.prisma.$queryRaw<{ anio: number }[]>`
      SELECT DISTINCT EXTRACT(YEAR FROM fecha)::int AS anio
      FROM feriados
      ORDER BY anio DESC
    `
    return result.map((r) => r.anio)
  }
}
