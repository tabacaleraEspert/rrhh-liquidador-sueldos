import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import PDFDocument from 'pdfkit'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service.js'

const MESES = [
  '', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

type LiqData = Prisma.LiquidacionGetPayload<{
  include: {
    items: { orderBy: { orden: 'asc' } }
    empleado: { include: { categoria: true } }
    periodo: true
  }
}>

function fmt(val: number): string {
  return val.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function fmtCuil(cuil: string | null): string {
  if (!cuil || cuil.length < 10) return cuil ?? '—'
  const digits = cuil.replace(/\D/g, '')
  if (digits.length === 11) return `${digits.slice(0, 2)}-${digits.slice(2, 10)}-${digits.slice(10)}`
  return cuil
}

function fmtDate(date: Date | string | null): string {
  if (!date) return '—'
  const d = new Date(date)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

@Injectable()
export class RecibosService {
  constructor(private readonly prisma: PrismaService) {}

  async generateBuffer(periodoId: string, empleadoId: string): Promise<Buffer> {
    const liq = await this.prisma.liquidacion.findUnique({
      where: { periodoId_empleadoId: { periodoId, empleadoId } },
      include: {
        items: { orderBy: { orden: 'asc' } },
        empleado: { include: { categoria: true } },
        periodo: true,
      },
    })
    if (!liq) throw new NotFoundException('Liquidación no encontrada')
    if (liq.estado === 'BORRADOR') throw new BadRequestException('La liquidación no fue calculada aún')

    const buffer = await this.buildPdf(liq)

    await this.prisma.recibo.upsert({
      where: { liquidacionId: liq.id },
      create: { liquidacionId: liq.id, generadoEn: new Date() },
      update: { generadoEn: new Date() },
    })

    return buffer
  }

  async generarTodos(periodoId: string): Promise<{ generados: number; errores: number }> {
    const periodo = await this.prisma.periodoLiquidacion.findUnique({
      where: { id: periodoId },
      include: { liquidaciones: { where: { estado: 'CALCULADO' } } },
    })
    if (!periodo) throw new NotFoundException(`Período ${periodoId} no encontrado`)

    let generados = 0
    let errores = 0
    for (const liq of periodo.liquidaciones) {
      try {
        await this.generateBuffer(periodoId, liq.empleadoId)
        generados++
      } catch {
        errores++
      }
    }
    return { generados, errores }
  }

  // ── Construcción del PDF ─────────────────────────────────────────────────────

  private buildPdf(liq: LiqData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 45, bufferPages: true })
      const chunks: Buffer[] = []
      doc.on('data', (c: Buffer) => chunks.push(c))
      doc.on('end', () => resolve(Buffer.concat(chunks)))
      doc.on('error', reject)

      const { empleado, periodo, items } = liq
      const W = doc.page.width - 90

      // ── Encabezado empresa ────────────────────────────────────────────────────
      doc.font('Helvetica-Bold').fontSize(13).text('TABACALERA ESPERT S.A.', 45, 45)
      doc.font('Helvetica').fontSize(8)
        .text('CUIT: 30-XXXXXXXX-X  |  Av. Independencia 1234, Buenos Aires', 45, doc.y + 2)

      doc.font('Helvetica-Bold').fontSize(11)
        .text('RECIBO DE HABERES', { align: 'right' })
      doc.font('Helvetica').fontSize(8)
        .text(`Período: ${MESES[periodo.mes]} ${periodo.anio}`, { align: 'right' })

      this.hline(doc, 45, doc.y + 6, W)

      // ── Datos del empleado ────────────────────────────────────────────────────
      const yEmp = doc.y + 8
      doc.font('Helvetica-Bold').fontSize(8).text('EMPLEADO', 45, yEmp)
      doc.font('Helvetica').fontSize(9)
        .text(`${empleado.apellido}, ${empleado.nombre}`, 45, doc.y + 2)

      const col2 = 45 + W / 2
      doc.font('Helvetica-Bold').fontSize(8).text('LEGAJO', col2, yEmp)
      doc.font('Helvetica').fontSize(9).text(empleado.legajo ?? '—', col2, yEmp + 10)

      doc.font('Helvetica-Bold').fontSize(8).text('CUIL', 45, doc.y + 6)
      doc.font('Helvetica').fontSize(9).text(fmtCuil(empleado.cuil), 45, doc.y + 2)

      doc.font('Helvetica-Bold').fontSize(8).text('CATEGORÍA', col2, doc.y - 16)
      doc.font('Helvetica').fontSize(9)
        .text(empleado.categoria?.nombre ?? '—', col2, doc.y - 6)

      doc.font('Helvetica-Bold').fontSize(8).text('FECHA INGRESO', 45, doc.y + 6)
      doc.font('Helvetica').fontSize(9).text(fmtDate(empleado.fechaIngreso), 45, doc.y + 2)

      doc.font('Helvetica-Bold').fontSize(8).text('PERÍODO', col2, doc.y - 16)
      doc.font('Helvetica').fontSize(9)
        .text(`${fmtDate(periodo.fechaDesde)} al ${fmtDate(periodo.fechaHasta)}`, col2, doc.y - 6)

      this.hline(doc, 45, doc.y + 8, W)

      // ── Tabla de conceptos ────────────────────────────────────────────────────
      const yTableHeader = doc.y + 6
      const colCodigo = 45
      const colConcepto = 95
      const colCant = 370
      const colImporte = 430

      doc.font('Helvetica-Bold').fontSize(7.5)
        .text('CÓD.', colCodigo, yTableHeader)
        .text('CONCEPTO', colConcepto, yTableHeader)
        .text('CANT.', colCant, yTableHeader, { width: 55, align: 'right' })
        .text('IMPORTE', colImporte, yTableHeader, { width: W - (colImporte - 45), align: 'right' })

      this.hline(doc, 45, doc.y + 3, W)

      const haberes = items.filter((i) => i.tipo === 'HABER')
      const deducciones = items.filter((i) => i.tipo === 'DEDUCCION')
      const informativos = items.filter((i) => i.tipo === 'INFORMATIVO')

      doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#555')
        .text('HABERES', colCodigo, doc.y + 5)
      doc.fillColor('#000')
      for (const item of haberes) {
        this.itemRow(doc, item, colCodigo, colConcepto, colCant, colImporte, W, false)
      }

      this.hline(doc, 45, doc.y + 4, W, '#ccc')
      doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#555')
        .text('DEDUCCIONES', colCodigo, doc.y + 4)
      doc.fillColor('#000')
      for (const item of deducciones) {
        this.itemRow(doc, item, colCodigo, colConcepto, colCant, colImporte, W, true)
      }

      if (informativos.length > 0) {
        this.hline(doc, 45, doc.y + 4, W, '#ccc')
        doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#555')
          .text('CONTRIBUCIONES PATRONALES (informativo)', colCodigo, doc.y + 4)
        doc.fillColor('#888')
        for (const item of informativos) {
          this.itemRow(doc, item, colCodigo, colConcepto, colCant, colImporte, W, false)
        }
        doc.fillColor('#000')
      }

      // ── Totales ────────────────────────────────────────────────────────────────
      this.hline(doc, 45, doc.y + 6, W)

      const yTotales = doc.y + 6
      const totalWidth = W - (colCant - 45)
      doc.font('Helvetica').fontSize(8.5)
        .text('Total haberes:', colCant - 80, yTotales, { width: 80, align: 'right' })
        .text(`$${fmt(Number(liq.totalHaberes))}`, colCant, yTotales, { width: totalWidth, align: 'right' })

      doc.text('Total deducciones:', colCant - 80, doc.y + 3, { width: 80, align: 'right' })
        .text(`$${fmt(Number(liq.totalDeducciones))}`, colCant, doc.y - 10, { width: totalWidth, align: 'right' })

      this.hline(doc, colCant - 85, doc.y + 5, W - (colCant - 45) + 85)

      doc.font('Helvetica-Bold').fontSize(10)
        .text('NETO A COBRAR:', colCant - 100, doc.y + 4, { width: 100, align: 'right' })
        .text(`$${fmt(Number(liq.neto))}`, colCant, doc.y - 14, { width: totalWidth, align: 'right' })

      this.hline(doc, 45, doc.y + 10, W)

      // ── Firmas ────────────────────────────────────────────────────────────────
      const yFirmas = doc.y + 20
      const firmaCenterLeft = 45 + W / 4
      const firmaCenterRight = 45 + (3 * W) / 4

      this.hline(doc, firmaCenterLeft - 60, yFirmas, 120, '#000')
      this.hline(doc, firmaCenterRight - 60, yFirmas, 120, '#000')

      doc.font('Helvetica').fontSize(7.5)
        .text('Firma y aclaración del empleado', firmaCenterLeft - 60, yFirmas + 3, { width: 120, align: 'center' })
        .text('Firma empleador', firmaCenterRight - 60, yFirmas + 3, { width: 120, align: 'center' })

      // ── Pie ───────────────────────────────────────────────────────────────────
      const yPie = doc.page.height - 35
      doc.font('Helvetica').fontSize(6.5).fillColor('#999')
        .text(
          `Recibo generado el ${fmtDate(new Date())}  |  Conserve este comprobante  |  LCT Art. 140`,
          45, yPie, { width: W, align: 'center' },
        )

      doc.end()
    })
  }

  private itemRow(
    doc: PDFKit.PDFDocument,
    item: { codigo: string; descripcion: string; cantidad: Prisma.Decimal | null; importe: Prisma.Decimal },
    colCodigo: number, colConcepto: number, colCant: number, colImporte: number,
    W: number, negativo: boolean,
  ) {
    const y = doc.y + 3
    const cantidad = item.cantidad ? String(Number(item.cantidad)) : ''
    const importe = `${negativo ? '−' : ''}$${fmt(Number(item.importe))}`
    doc.font('Helvetica').fontSize(8.5)
      .text(item.codigo, colCodigo, y, { width: colConcepto - colCodigo - 4 })
      .text(item.descripcion, colConcepto, y, { width: colCant - colConcepto - 6 })
      .text(cantidad, colCant, y, { width: 55, align: 'right' })
      .text(importe, colImporte, y, { width: W - (colImporte - 45), align: 'right' })
  }

  private hline(doc: PDFKit.PDFDocument, x: number, y: number, width: number, color = '#000') {
    doc.moveTo(x, y).lineTo(x + width, y).strokeColor(color).lineWidth(0.5).stroke()
  }
}
