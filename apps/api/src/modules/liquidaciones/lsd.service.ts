import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service.js'
import { validarCuil } from '../../utils/cuil.js'

const MESES = [
  '', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

// Códigos de haberes estándar del CalculadorService
const HABERES_ESTANDAR = new Set(['001', '002', '003', '010', '011', '020'])
// Códigos de deducciones estándar
const DEDUCCIONES_ESTANDAR = new Set(['050', '060', '061', '062', '063', '064', '070', '071', '072'])

function fmtImporte(val: number): string {
  return val.toFixed(2)
}

function fmtFecha(date: Date | string | null | undefined): string {
  if (!date) return ''
  return new Date(date).toISOString().slice(0, 10)
}

function fmtCuil(cuil: string | null): string {
  if (!cuil) return ''.padEnd(11, '0')
  return cuil.replace(/\D/g, '').padEnd(11, '0').slice(0, 11)
}

interface RegistroLsd {
  cuil: string
  apellidoNombre: string
  legajo: string
  fechaIngreso: string
  categoria: string
  periodo: string
  diasTrabajados: number
  // Haberes
  basico: number
  antiguedad: number
  presentismo: number
  he50: number
  he100: number
  vacaciones: number
  otrosHaberes: number
  totalHaberes: number
  // Deducciones
  descAusencias: number
  aporteJub: number
  aporteInssjp: number
  aporteOs: number
  cuotaSindical: number
  cuotaSolidaria: number
  adelantos: number
  embargos: number
  otrasDed: number
  totalDeducciones: number
  neto: number
  // Contribuciones patronales (desglosadas desde snapshot de tasas)
  contribJub: number
  contribInssjp: number
  contribOs: number
  contribAf: number
  contribDesempleo: number
  totalContribPatronal: number
  // Extra
  obraSocial: string
  cbu: string
}

@Injectable()
export class LsdService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Generación del archivo LSD ─────────────────────────────────────────────

  async generarArchivo(periodoId: string): Promise<{ contenido: string; nombre: string }> {
    const periodo = await this.prisma.periodoLiquidacion.findUnique({
      where: { id: periodoId },
      include: {
        liquidaciones: {
          where: { estado: 'CALCULADO' },
          include: {
            empleado: { include: { categoria: true } },
            items: { orderBy: { orden: 'asc' } },
          },
        },
      },
    })

    if (!periodo) throw new NotFoundException(`Período ${periodoId} no encontrado`)
    if (periodo.liquidaciones.length === 0) {
      throw new BadRequestException('No hay liquidaciones calculadas en este período')
    }

    const registros: RegistroLsd[] = []

    for (const liq of periodo.liquidaciones) {
      const params = liq.snapshotParametros as Record<string, string>

      // Mapa código → suma de importes (puede haber múltiples items con el mismo código)
      const itemMap: Record<string, number> = {}
      for (const item of liq.items) {
        itemMap[item.codigo] = (itemMap[item.codigo] ?? 0) + Number(item.importe)
      }

      // Base imponible deducida desde el aporte jubilatorio (igual que F931Service)
      const tasaJub = Number(params.jubilacionEmpleado) / 100
      const baseImponible = tasaJub > 0
        ? Math.round((itemMap['060'] ?? 0) / tasaJub * 100) / 100
        : Number(liq.totalHaberes)

      // Contribuciones patronales individuales desde snapshot
      const r = (v: number) => Math.round(v * 100) / 100
      const contribJub = r(baseImponible * (Number(params.jubilacionPatronal) / 100))
      const contribInssjp = r(baseImponible * (Number(params.inssjpPatronal) / 100))
      const contribOs = r(baseImponible * (Number(params.obraSocialPatronal) / 100))
      const contribAf = r(baseImponible * (Number(params.asignacionesFamiliares) / 100))
      const contribDesempleo = r(baseImponible * (Number(params.fondoDesempleo) / 100))

      // Días trabajados (ausencias en cantidad, no importe)
      const diasAusencia = liq.items
        .filter((i) => i.codigo === '050')
        .reduce((acc, i) => acc + Number(i.cantidad ?? 0), 0)
      const diasTrabajados = Math.max(0, 30 - Math.round(diasAusencia))

      // Haberes y deducciones "otros" (conceptos fuera del set estándar)
      const otrosHaberes = liq.items
        .filter((i) => i.tipo === 'HABER' && !HABERES_ESTANDAR.has(i.codigo))
        .reduce((acc, i) => acc + Number(i.importe), 0)

      const otrasDed = liq.items
        .filter((i) => i.tipo === 'DEDUCCION' && !DEDUCCIONES_ESTANDAR.has(i.codigo))
        .reduce((acc, i) => acc + Number(i.importe), 0)

      registros.push({
        cuil: fmtCuil(liq.empleado.cuil),
        apellidoNombre: `${liq.empleado.apellido} ${liq.empleado.nombre}`.toUpperCase(),
        legajo: liq.empleado.legajo,
        fechaIngreso: fmtFecha(liq.empleado.fechaIngreso),
        categoria: liq.empleado.categoria?.nombre ?? '',
        periodo: `${periodo.anio}${String(periodo.mes).padStart(2, '0')}`,
        diasTrabajados,
        basico: itemMap['001'] ?? 0,
        antiguedad: itemMap['002'] ?? 0,
        presentismo: itemMap['003'] ?? 0,
        he50: itemMap['010'] ?? 0,
        he100: itemMap['011'] ?? 0,
        vacaciones: itemMap['020'] ?? 0,
        otrosHaberes,
        totalHaberes: Number(liq.totalHaberes),
        descAusencias: itemMap['050'] ?? 0,
        aporteJub: itemMap['060'] ?? 0,
        aporteInssjp: itemMap['061'] ?? 0,
        aporteOs: itemMap['062'] ?? 0,
        cuotaSindical: itemMap['063'] ?? 0,
        cuotaSolidaria: itemMap['064'] ?? 0,
        adelantos: itemMap['070'] ?? 0,
        embargos: itemMap['071'] ?? 0,
        otrasDed,
        totalDeducciones: Number(liq.totalDeducciones),
        neto: Number(liq.neto),
        contribJub,
        contribInssjp,
        contribOs,
        contribAf,
        contribDesempleo,
        totalContribPatronal: contribJub + contribInssjp + contribOs + contribAf + contribDesempleo,
        obraSocial: liq.empleado.obraSocial ?? '',
        cbu: '', // Fase 5 — aún sin CBU en DB
      })
    }

    const contenido = this.buildTxt(registros, periodo.anio, periodo.mes)
    const nombre = `LSD_${periodo.anio}${String(periodo.mes).padStart(2, '0')}_Espert.txt`
    return { contenido, nombre }
  }

  private buildTxt(registros: RegistroLsd[], anio: number, mes: number): string {
    const lines: string[] = []

    lines.push('# LIBRO DE SUELDOS DIGITAL — RG AFIP 3781')
    lines.push('# EMPLEADOR: TABACALERA ESPERT S.A.')
    lines.push('# CUIT: 30-XXXXXXXX-X')
    lines.push(`# PERIODO: ${MESES[mes]} ${anio} (${anio}${String(mes).padStart(2, '0')})`)
    lines.push(`# EMPLEADOS: ${registros.length}`)
    lines.push(`# GENERADO: ${new Date().toISOString().slice(0, 10)}`)
    lines.push('# ADVERTENCIA: Validar con estudio contable antes de subir a AFIP')
    lines.push('')

    lines.push([
      'CUIL', 'APELLIDO_NOMBRE', 'LEGAJO', 'FECHA_INGRESO', 'CATEGORIA',
      'PERIODO', 'DIAS_TRABAJADOS',
      'SUELDO_BASICO', 'ANTIGUEDAD', 'PRESENTISMO', 'HE_50PCT', 'HE_100PCT',
      'VACACIONES', 'OTROS_HABERES', 'TOTAL_HABERES',
      'DESC_AUSENCIAS', 'APORTE_JUBILACION', 'APORTE_INSSJP', 'APORTE_OS',
      'CUOTA_SINDICAL', 'CUOTA_SOLIDARIA', 'ADELANTOS', 'EMBARGOS', 'OTRAS_DED',
      'TOTAL_DEDUCCIONES', 'NETO',
      'CONTRIB_JUBILACION', 'CONTRIB_INSSJP', 'CONTRIB_OS',
      'CONTRIB_AF', 'CONTRIB_DESEMPLEO', 'TOTAL_CONTRIB_PATRONAL',
      'OBRA_SOCIAL', 'CBU',
    ].join(';'))

    for (const r of registros) {
      lines.push([
        r.cuil, r.apellidoNombre, r.legajo, r.fechaIngreso, r.categoria,
        r.periodo, String(r.diasTrabajados),
        fmtImporte(r.basico), fmtImporte(r.antiguedad), fmtImporte(r.presentismo),
        fmtImporte(r.he50), fmtImporte(r.he100),
        fmtImporte(r.vacaciones), fmtImporte(r.otrosHaberes), fmtImporte(r.totalHaberes),
        fmtImporte(r.descAusencias), fmtImporte(r.aporteJub),
        fmtImporte(r.aporteInssjp), fmtImporte(r.aporteOs),
        fmtImporte(r.cuotaSindical), fmtImporte(r.cuotaSolidaria),
        fmtImporte(r.adelantos), fmtImporte(r.embargos), fmtImporte(r.otrasDed),
        fmtImporte(r.totalDeducciones), fmtImporte(r.neto),
        fmtImporte(r.contribJub), fmtImporte(r.contribInssjp),
        fmtImporte(r.contribOs), fmtImporte(r.contribAf),
        fmtImporte(r.contribDesempleo), fmtImporte(r.totalContribPatronal),
        r.obraSocial, r.cbu,
      ].join(';'))
    }

    const sum = (fn: (r: RegistroLsd) => number) => registros.reduce((acc, r) => acc + fn(r), 0)
    lines.push('')
    lines.push('# TOTALES')
    lines.push(`# Total haberes:              ${fmtImporte(sum((r) => r.totalHaberes))}`)
    lines.push(`# Total deducciones:          ${fmtImporte(sum((r) => r.totalDeducciones))}`)
    lines.push(`# Total neto:                 ${fmtImporte(sum((r) => r.neto))}`)
    lines.push(`# Total contrib. patronal:    ${fmtImporte(sum((r) => r.totalContribPatronal))}`)
    lines.push(`# COSTO LABORAL TOTAL:        ${fmtImporte(sum((r) => r.totalHaberes + r.totalContribPatronal))}`)

    return lines.join('\r\n')
  }

  // ── Validación de CUILes del período ──────────────────────────────────────

  async validarCuilesPeriodo(periodoId: string) {
    const periodo = await this.prisma.periodoLiquidacion.findUnique({
      where: { id: periodoId },
      include: {
        liquidaciones: {
          include: {
            empleado: {
              select: { id: true, legajo: true, nombre: true, apellido: true, cuil: true },
            },
          },
        },
      },
    })

    if (!periodo) throw new NotFoundException(`Período ${periodoId} no encontrado`)

    const detalles = periodo.liquidaciones.map((liq) => {
      const { valido, motivo } = validarCuil(liq.empleado.cuil)
      return {
        empleadoId: liq.empleado.id,
        legajo: liq.empleado.legajo,
        nombre: `${liq.empleado.apellido}, ${liq.empleado.nombre}`,
        cuil: liq.empleado.cuil ?? null,
        valido,
        motivo: motivo ?? null,
      }
    })

    return {
      total: detalles.length,
      validos: detalles.filter((d) => d.valido).length,
      sinCuil: detalles.filter((d) => !d.cuil).length,
      invalidos: detalles.filter((d) => !d.valido).length,
      detalles,
    }
  }
}
