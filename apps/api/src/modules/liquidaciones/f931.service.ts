import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service.js'

const MESES = [
  '', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

// Situación de revista — CCT relación de dependencia mensualizado
const SITUACION_REVISTA = '1'

// Código RNOS obras sociales (placeholder — confirmar con RRHH por empleado)
const RNOS_DEFAULT = '000000'

function fmtCuil(cuil: string | null): string {
  if (!cuil) return ''.padEnd(11, '0')
  return cuil.replace(/\D/g, '').padEnd(11, '0').slice(0, 11)
}

function fmtImporte(val: number): string {
  // SICOSS usa 2 decimales sin separador de miles, punto decimal
  return val.toFixed(2)
}

function pad(val: string | number, len: number, char = ' ', right = false): string {
  const s = String(val)
  if (right) return s.slice(0, len).padEnd(len, char)
  return s.slice(0, len).padStart(len, char)
}

interface RegistroEmpleado {
  cuil: string
  apellidoNombre: string
  situacionRevista: string
  periodo: string              // AAAAMM
  diasTrabajados: number
  remuneracionBruta: number
  remuneracionImponible: number
  aporteJubilacion: number
  aporteInssjp: number
  aporteObraSocial: number
  contribJubilacion: number
  contribInssjp: number
  contribObraSocial: number
  contribAsignaciones: number
  contribDesempleo: number
  rnos: string
}

@Injectable()
export class F931Service {
  constructor(private readonly prisma: PrismaService) {}

  async generarArchivo(periodoId: string): Promise<{ contenido: string; nombre: string }> {
    const periodo = await this.prisma.periodoLiquidacion.findUnique({
      where: { id: periodoId },
      include: {
        liquidaciones: {
          where: { estado: 'CALCULADO' },
          include: {
            empleado: true,
            items: { orderBy: { orden: 'asc' } },
          },
        },
      },
    })

    if (!periodo) throw new NotFoundException(`Período ${periodoId} no encontrado`)
    if (periodo.liquidaciones.length === 0) {
      throw new BadRequestException('No hay liquidaciones calculadas en este período')
    }

    const registros: RegistroEmpleado[] = []

    for (const liq of periodo.liquidaciones) {
      const params = liq.snapshotParametros as Record<string, string>
      const itemMap = Object.fromEntries(liq.items.map((i) => [i.codigo, Number(i.importe)]))

      // Base imponible: se deduce del aporte jubilatorio (siempre presente)
      const tasaJub = Number(params.jubilacionEmpleado) / 100
      const remuneracionImponible = tasaJub > 0
        ? Math.round((itemMap['060'] ?? 0) / tasaJub * 100) / 100
        : Number(liq.totalHaberes)

      const remuneracionBruta = Number(liq.totalHaberes)

      // Contribuciones patronales individuales desde snapshot de tasas
      const contribJubilacion = remuneracionImponible * (Number(params.jubilacionPatronal) / 100)
      const contribInssjp = remuneracionImponible * (Number(params.inssjpPatronal) / 100)
      const contribObraSocial = remuneracionImponible * (Number(params.obraSocialPatronal) / 100)
      const contribAsignaciones = remuneracionImponible * (Number(params.asignacionesFamiliares) / 100)
      const contribDesempleo = remuneracionImponible * (Number(params.fondoDesempleo) / 100)

      // Días trabajados: 30 por defecto (período mensual completo)
      const ausencias = liq.items
        .filter((i) => i.codigo === '050')
        .reduce((acc, i) => acc + Number(i.cantidad ?? 0), 0)
      const diasTrabajados = Math.max(0, 30 - Math.round(ausencias))

      registros.push({
        cuil: fmtCuil(liq.empleado.cuil),
        apellidoNombre: `${liq.empleado.apellido} ${liq.empleado.nombre}`.toUpperCase(),
        situacionRevista: SITUACION_REVISTA,
        periodo: `${periodo.anio}${String(periodo.mes).padStart(2, '0')}`,
        diasTrabajados,
        remuneracionBruta,
        remuneracionImponible,
        aporteJubilacion: itemMap['060'] ?? 0,
        aporteInssjp: itemMap['061'] ?? 0,
        aporteObraSocial: itemMap['062'] ?? 0,
        contribJubilacion: Math.round(contribJubilacion * 100) / 100,
        contribInssjp: Math.round(contribInssjp * 100) / 100,
        contribObraSocial: Math.round(contribObraSocial * 100) / 100,
        contribAsignaciones: Math.round(contribAsignaciones * 100) / 100,
        contribDesempleo: Math.round(contribDesempleo * 100) / 100,
        rnos: RNOS_DEFAULT,
      })
    }

    const contenido = this.buildTxt(registros, periodo.anio, periodo.mes)
    const nombre = `F931_${periodo.anio}${String(periodo.mes).padStart(2, '0')}_Espert.txt`

    return { contenido, nombre }
  }

  // ── Formato SICOSS — delimitado por punto y coma ──────────────────────────
  // Estructura compatible con importación manual en SiAp/SICOSS.
  // ⚠️ Validar con el estudio contable antes de presentar ante AFIP.
  private buildTxt(registros: RegistroEmpleado[], anio: number, mes: number): string {
    const lines: string[] = []

    // Cabecera del archivo
    lines.push('# F.931 - DECLARACION JURADA DE APORTES Y CONTRIBUCIONES')
    lines.push(`# EMPLEADOR: TABACALERA ESPERT S.A.`)
    lines.push(`# CUIT: 30-XXXXXXXX-X`)
    lines.push(`# PERIODO: ${MESES[mes]} ${anio} (${anio}${String(mes).padStart(2, '0')})`)
    lines.push(`# EMPLEADOS DECLARADOS: ${registros.length}`)
    lines.push(`# GENERADO: ${new Date().toISOString().slice(0, 10)}`)
    lines.push(`# FORMATO: SICOSS semicolon-delimited`)
    lines.push(`# ADVERTENCIA: Verificar con estudio contable antes de presentar ante ARCA/AFIP`)
    lines.push('')

    // Encabezado de columnas
    lines.push([
      'CUIL',
      'APELLIDO_NOMBRE',
      'SITUACION_REVISTA',
      'PERIODO',
      'DIAS_TRABAJADOS',
      'REMUNERACION_BRUTA',
      'REMUNERACION_IMPONIBLE',
      'APORTE_JUBILACION',
      'APORTE_INSSJP',
      'APORTE_OBRA_SOCIAL',
      'CONTRIB_JUBILACION',
      'CONTRIB_INSSJP',
      'CONTRIB_OBRA_SOCIAL',
      'CONTRIB_ASIGNACIONES',
      'CONTRIB_DESEMPLEO',
      'RNOS_OBRA_SOCIAL',
    ].join(';'))

    // Registros por empleado
    for (const r of registros) {
      lines.push([
        r.cuil,
        pad(r.apellidoNombre, 30, ' ', true),
        r.situacionRevista,
        r.periodo,
        String(r.diasTrabajados),
        fmtImporte(r.remuneracionBruta),
        fmtImporte(r.remuneracionImponible),
        fmtImporte(r.aporteJubilacion),
        fmtImporte(r.aporteInssjp),
        fmtImporte(r.aporteObraSocial),
        fmtImporte(r.contribJubilacion),
        fmtImporte(r.contribInssjp),
        fmtImporte(r.contribObraSocial),
        fmtImporte(r.contribAsignaciones),
        fmtImporte(r.contribDesempleo),
        r.rnos,
      ].join(';'))
    }

    // Totales al pie
    const sum = (fn: (r: RegistroEmpleado) => number) =>
      registros.reduce((acc, r) => acc + fn(r), 0)

    lines.push('')
    lines.push('# TOTALES')
    lines.push(`# Total remuneracion bruta:       ${fmtImporte(sum((r) => r.remuneracionBruta))}`)
    lines.push(`# Total remuneracion imponible:   ${fmtImporte(sum((r) => r.remuneracionImponible))}`)
    lines.push(`# Total aportes empleados:        ${fmtImporte(sum((r) => r.aporteJubilacion + r.aporteInssjp + r.aporteObraSocial))}`)
    lines.push(`# Total contribuciones patronales:${fmtImporte(sum((r) => r.contribJubilacion + r.contribInssjp + r.contribObraSocial + r.contribAsignaciones + r.contribDesempleo))}`)
    lines.push(`# TOTAL OBLIGACION:               ${fmtImporte(sum((r) => r.aporteJubilacion + r.aporteInssjp + r.aporteObraSocial + r.contribJubilacion + r.contribInssjp + r.contribObraSocial + r.contribAsignaciones + r.contribDesempleo))}`)

    return lines.join('\r\n')
  }
}
