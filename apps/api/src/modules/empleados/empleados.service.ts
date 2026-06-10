import { Injectable, Logger } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service.js'
import { HumandService } from '../humand/humand.service.js'
import { getField, getSegmentation } from '../humand/humand.types.js'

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
      include: { categoria: true },
    })
  }

  // Nombres de campos custom en Humand — ajustar si difieren en la instancia de Espert
  private static readonly FIELD_DNI = 'dni'
  private static readonly FIELD_CUIL_CODE = 'cuil'   // código 3 dígitos (ej: "207")
  private static readonly FIELD_OBRA_SOCIAL = 'obra social'
  private static readonly SEG_SECTOR = 'sector'
  private static readonly SEG_TURNO = 'turno'

  private buildCuil(dni: string, cuilCode: string): string | null {
    if (cuilCode.length !== 3) return null
    return `${cuilCode.slice(0, 2)}${dni.padStart(8, '0')}${cuilCode.slice(2)}`
  }

  async syncFromHumand(): Promise<{ created: number; updated: number; total: number; sinCuil: number }> {
    this.logger.log('Iniciando sync desde Humand...')
    const humandUsers = await this.humand.getAllUsers()

    let created = 0
    let updated = 0
    let sinCuil = 0

    for (const user of humandUsers) {
      // Extraer campos del array fields[]
      const dni = getField(user, EmpleadosService.FIELD_DNI) ?? `dni-${user.id}`
      const cuilCode = getField(user, EmpleadosService.FIELD_CUIL_CODE)
      const cuil = cuilCode ? this.buildCuil(dni, cuilCode) : null
      if (!cuil) sinCuil++

      // Extraer segmentaciones
      const sector = getSegmentation(user, EmpleadosService.SEG_SECTOR)
      const turno = getSegmentation(user, EmpleadosService.SEG_TURNO)

      const data = {
        nombre: user.firstName,
        apellido: user.lastName,
        email: user.email ?? null,
        dni,
        cuil,
        legajo: user.employeeInternalId ?? String(user.id),
        sector,
        cargo: user.position ?? null,
        turno,
        fechaIngreso: user.hiringDate ? new Date(user.hiringDate) : new Date(),
        fechaEgreso: user.terminationDate ? new Date(user.terminationDate) : null,
        activo: user.status === 'ACTIVE',
        obraSocial: getField(user, EmpleadosService.FIELD_OBRA_SOCIAL),
        humandSyncedAt: new Date(),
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

    this.logger.log(`Sync completado: ${created} creados, ${updated} actualizados, ${sinCuil} sin CUIL`)
    return { created, updated, total: humandUsers.length, sinCuil }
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
}
