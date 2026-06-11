import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service.js'
import ExcelJS from 'exceljs'

@Injectable()
export class ReportesService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Costo laboral del período ─────────────────────────────────────────────────

  async costoLaboral(periodoId: string) {
    const periodo = await this.prisma.periodoLiquidacion.findUnique({
      where: { id: periodoId },
      include: {
        liquidaciones: {
          where: { estado: { not: 'BORRADOR' } },
          include: {
            empleado: { include: { categoria: true } },
            items: true,
          },
        },
      },
    })
    if (!periodo) throw new NotFoundException(`Período ${periodoId} no encontrado`)

    const liquidaciones = periodo.liquidaciones

    const totalHaberes = liquidaciones.reduce((s, l) => s + Number(l.totalHaberes), 0)
    const totalDeducciones = liquidaciones.reduce((s, l) => s + Number(l.totalDeducciones), 0)
    const totalContribPatronal = liquidaciones.reduce((s, l) => s + Number(l.totalContribPatronal), 0)
    const totalNeto = liquidaciones.reduce((s, l) => s + Number(l.neto), 0)
    const costoTotal = totalNeto + totalContribPatronal

    // Desglose por categoría
    const porCategoria = new Map<string, { nombre: string; empleados: number; haberes: number; neto: number; costoTotal: number }>()
    for (const liq of liquidaciones) {
      const cat = liq.empleado.categoria?.nombre ?? 'Sin categoría'
      const entry = porCategoria.get(cat) ?? { nombre: cat, empleados: 0, haberes: 0, neto: 0, costoTotal: 0 }
      entry.empleados++
      entry.haberes += Number(liq.totalHaberes)
      entry.neto += Number(liq.neto)
      entry.costoTotal += Number(liq.neto) + Number(liq.totalContribPatronal)
      porCategoria.set(cat, entry)
    }

    // Desglose conceptual (suma por código de ítem)
    const porConcepto = new Map<string, { codigo: string; descripcion: string; tipo: string; total: number }>()
    for (const liq of liquidaciones) {
      for (const item of liq.items) {
        const entry = porConcepto.get(item.codigo) ?? {
          codigo: item.codigo,
          descripcion: item.descripcion,
          tipo: item.tipo,
          total: 0,
        }
        entry.total += Number(item.importe)
        porConcepto.set(item.codigo, entry)
      }
    }

    return {
      periodo: {
        id: periodo.id,
        anio: periodo.anio,
        mes: periodo.mes,
        tipo: periodo.tipo,
        estado: periodo.estado,
      },
      resumen: {
        empleados: liquidaciones.length,
        totalHaberes,
        totalDeducciones,
        totalContribPatronal,
        totalNeto,
        costoTotal,
      },
      porCategoria: [...porCategoria.values()].sort((a, b) => b.costoTotal - a.costoTotal),
      porConcepto: [...porConcepto.values()]
        .filter((c) => c.tipo !== 'INFORMATIVO')
        .sort((a, b) => a.codigo.localeCompare(b.codigo)),
    }
  }

  // ── Comparativo mes a mes ─────────────────────────────────────────────────────

  async comparativo(anio?: number) {
    const where = anio ? { anio } : {}

    const periodos = await this.prisma.periodoLiquidacion.findMany({
      where: { ...where, estado: { in: ['CERRADO', 'EXPORTADO', 'EN_PROCESO'] } },
      include: {
        liquidaciones: {
          where: { estado: { not: 'BORRADOR' } },
          select: {
            totalHaberes: true,
            totalDeducciones: true,
            totalContribPatronal: true,
            neto: true,
          },
        },
      },
      orderBy: [{ anio: 'asc' }, { mes: 'asc' }],
    })

    return periodos.map((p) => {
      const liquidaciones = p.liquidaciones
      const totalHaberes = liquidaciones.reduce((s, l) => s + Number(l.totalHaberes), 0)
      const totalDeducciones = liquidaciones.reduce((s, l) => s + Number(l.totalDeducciones), 0)
      const totalContribPatronal = liquidaciones.reduce((s, l) => s + Number(l.totalContribPatronal), 0)
      const totalNeto = liquidaciones.reduce((s, l) => s + Number(l.neto), 0)
      return {
        id: p.id,
        anio: p.anio,
        mes: p.mes,
        tipo: p.tipo,
        estado: p.estado,
        empleados: liquidaciones.length,
        totalHaberes,
        totalDeducciones,
        totalContribPatronal,
        totalNeto,
        costoTotal: totalNeto + totalContribPatronal,
      }
    })
  }

  // ── Resumen obra social ───────────────────────────────────────────────────────

  async obraSocial(periodoId: string) {
    const periodo = await this.prisma.periodoLiquidacion.findUnique({ where: { id: periodoId } })
    if (!periodo) throw new NotFoundException(`Período ${periodoId} no encontrado`)

    const liquidaciones = await this.prisma.liquidacion.findMany({
      where: { periodoId, estado: { not: 'BORRADOR' } },
      include: {
        empleado: { select: { nombre: true, apellido: true, legajo: true, cuil: true, obraSocial: true } },
        items: { where: { codigo: { in: ['APORT_OS', 'CONTR_OS'] } } },
      },
    })

    const porOs = new Map<string, {
      nombre: string
      empleados: number
      aporteEmpleado: number
      contribucionPatronal: number
      total: number
      detalle: Array<{ legajo: string; apellido: string; nombre: string; cuil: string | null; aporteEmpleado: number; contribucionPatronal: number }>
    }>()

    for (const liq of liquidaciones) {
      const os = liq.empleado.obraSocial ?? 'Sin obra social'
      const aportEmpleado = Number(liq.items.find((i) => i.codigo === 'APORT_OS')?.importe ?? 0)
      const contrPatronal = Number(liq.items.find((i) => i.codigo === 'CONTR_OS')?.importe ?? 0)

      const entry = porOs.get(os) ?? { nombre: os, empleados: 0, aporteEmpleado: 0, contribucionPatronal: 0, total: 0, detalle: [] }
      entry.empleados++
      entry.aporteEmpleado += Math.abs(aportEmpleado)
      entry.contribucionPatronal += contrPatronal
      entry.total += Math.abs(aportEmpleado) + contrPatronal
      entry.detalle.push({
        legajo: liq.empleado.legajo,
        apellido: liq.empleado.apellido,
        nombre: liq.empleado.nombre,
        cuil: liq.empleado.cuil,
        aporteEmpleado: Math.abs(aportEmpleado),
        contribucionPatronal: contrPatronal,
      })
      porOs.set(os, entry)
    }

    return {
      periodo: { id: periodo.id, anio: periodo.anio, mes: periodo.mes },
      porObraSocial: [...porOs.values()].sort((a, b) => b.total - a.total),
    }
  }

  // ── Exportación Excel ─────────────────────────────────────────────────────────

  async generarExcel(periodoId: string): Promise<{ buffer: Buffer; nombre: string }> {
    const periodo = await this.prisma.periodoLiquidacion.findUnique({
      where: { id: periodoId },
      include: {
        liquidaciones: {
          where: { estado: { not: 'BORRADOR' } },
          include: {
            empleado: { include: { categoria: true } },
            items: { orderBy: { orden: 'asc' } },
          },
          orderBy: { empleado: { apellido: 'asc' } },
        },
      },
    })
    if (!periodo) throw new NotFoundException(`Período ${periodoId} no encontrado`)

    const wb = new ExcelJS.Workbook()
    wb.creator = 'Liquidador Espert'
    wb.created = new Date()

    const mes2 = String(periodo.mes).padStart(2, '0')
    const nombreArchivo = `Liquidacion_${periodo.anio}${mes2}_Espert.xlsx`

    // ── Hoja 1: Nómina resumen ────────────────────────────────────────────────

    const wsNomina = wb.addWorksheet('Nómina', { views: [{ state: 'frozen', ySplit: 2 }] })
    wsNomina.columns = [
      { header: 'Legajo', key: 'legajo', width: 10 },
      { header: 'Apellido', key: 'apellido', width: 18 },
      { header: 'Nombre', key: 'nombre', width: 18 },
      { header: 'CUIL', key: 'cuil', width: 16 },
      { header: 'Categoría', key: 'categoria', width: 22 },
      { header: 'Haberes brutos', key: 'totalHaberes', width: 16 },
      { header: 'Deducciones', key: 'totalDeducciones', width: 16 },
      { header: 'Neto', key: 'neto', width: 16 },
      { header: 'Contrib. patronal', key: 'totalContribPatronal', width: 18 },
      { header: 'Costo total', key: 'costoTotal', width: 16 },
    ]

    this.estiloEncabezado(wsNomina.getRow(1))

    for (const liq of periodo.liquidaciones) {
      const row = wsNomina.addRow({
        legajo: liq.empleado.legajo,
        apellido: liq.empleado.apellido,
        nombre: liq.empleado.nombre,
        cuil: liq.empleado.cuil ?? '',
        categoria: liq.empleado.categoria?.nombre ?? '',
        totalHaberes: Number(liq.totalHaberes),
        totalDeducciones: Number(liq.totalDeducciones),
        neto: Number(liq.neto),
        totalContribPatronal: Number(liq.totalContribPatronal),
        costoTotal: Number(liq.neto) + Number(liq.totalContribPatronal),
      })
      ;['totalHaberes', 'totalDeducciones', 'neto', 'totalContribPatronal', 'costoTotal'].forEach((k) => {
        const cell = row.getCell(k)
        cell.numFmt = '#,##0.00'
      })
    }

    this.filaTotal(wsNomina, periodo.liquidaciones, ['totalHaberes', 'totalDeducciones', 'neto', 'totalContribPatronal', 'costoTotal'])

    // ── Hoja 2: Detalle por empleado ──────────────────────────────────────────

    const wsDetalle = wb.addWorksheet('Detalle conceptos', { views: [{ state: 'frozen', ySplit: 1 }] })
    wsDetalle.columns = [
      { header: 'Legajo', key: 'legajo', width: 10 },
      { header: 'Apellido', key: 'apellido', width: 18 },
      { header: 'Nombre', key: 'nombre', width: 18 },
      { header: 'Código', key: 'codigo', width: 14 },
      { header: 'Concepto', key: 'descripcion', width: 30 },
      { header: 'Tipo', key: 'tipo', width: 12 },
      { header: 'Cantidad', key: 'cantidad', width: 10 },
      { header: 'Importe', key: 'importe', width: 14 },
    ]

    this.estiloEncabezado(wsDetalle.getRow(1))

    for (const liq of periodo.liquidaciones) {
      for (const item of liq.items) {
        const row = wsDetalle.addRow({
          legajo: liq.empleado.legajo,
          apellido: liq.empleado.apellido,
          nombre: liq.empleado.nombre,
          codigo: item.codigo,
          descripcion: item.descripcion,
          tipo: item.tipo,
          cantidad: item.cantidad ? Number(item.cantidad) : null,
          importe: Number(item.importe),
        })
        row.getCell('importe').numFmt = '#,##0.00'
      }
    }

    // ── Hoja 3: Obra social ────────────────────────────────────────────────────

    const osData = await this.obraSocial(periodoId)
    const wsOs = wb.addWorksheet('Obra social')
    wsOs.columns = [
      { header: 'Obra social', key: 'nombre', width: 28 },
      { header: 'Empleados', key: 'empleados', width: 12 },
      { header: 'Aporte empleado', key: 'aporteEmpleado', width: 18 },
      { header: 'Contrib. patronal', key: 'contribucionPatronal', width: 18 },
      { header: 'Total', key: 'total', width: 16 },
    ]
    this.estiloEncabezado(wsOs.getRow(1))
    for (const os of osData.porObraSocial) {
      const row = wsOs.addRow(os)
      ;['aporteEmpleado', 'contribucionPatronal', 'total'].forEach((k) => {
        row.getCell(k).numFmt = '#,##0.00'
      })
    }

    // ── Hoja 4: Portada ───────────────────────────────────────────────────────

    const MESES = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

    const wsInfo = wb.addWorksheet('Info')
    wsInfo.getCell('A1').value = 'Tabacalera Espert S.A.'
    wsInfo.getCell('A2').value = `Liquidación de haberes — ${MESES[periodo.mes]} ${periodo.anio}`
    wsInfo.getCell('A3').value = `Período: ${periodo.fechaDesde?.toISOString?.().slice(0, 10) ?? ''} al ${periodo.fechaHasta?.toISOString?.().slice(0, 10) ?? ''}`
    wsInfo.getCell('A4').value = `Estado: ${periodo.estado}`
    wsInfo.getCell('A5').value = `Generado: ${new Date().toLocaleString('es-AR')}`

    wsInfo.getCell('A1').font = { bold: true, size: 14 }
    wsInfo.getCell('A2').font = { size: 12 }
    wsInfo.getColumn('A').width = 50

    const buffer = Buffer.from(await wb.xlsx.writeBuffer())
    return { buffer, nombre: nombreArchivo }
  }

  // ── Helpers ───────────────────────────────────────────────────────────────────

  private estiloEncabezado(row: ExcelJS.Row) {
    row.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } }
    row.alignment = { vertical: 'middle' }
    row.height = 20
  }

  private filaTotal(ws: ExcelJS.Worksheet, liquidaciones: any[], cols: string[]) {
    const totals: Record<string, number> = {}
    for (const col of cols) {
      totals[col] = liquidaciones.reduce((s: number, l: any) => {
        if (col === 'costoTotal') return s + Number(l.neto) + Number(l.totalContribPatronal)
        return s + Number(l[col] ?? 0)
      }, 0)
    }
    const row = ws.addRow({ legajo: 'TOTAL', ...totals })
    row.font = { bold: true }
    row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F0F0' } }
    for (const col of cols) {
      row.getCell(col).numFmt = '#,##0.00'
    }
  }
}
