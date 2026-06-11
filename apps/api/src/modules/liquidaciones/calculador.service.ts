import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { differenceInCalendarDays, differenceInYears } from 'date-fns'

// Tipos internos del calculador
export interface TramoAntiguedad {
  aniosDesde: number
  aniosHasta?: number | null
  porcentaje: number
}

export interface ContextoCalculo {
  empleado: {
    id: string
    fechaIngreso: Date
    cuil: string | null
    nombre: string
    apellido: string
    categoria: { codigo: string; nombre: string } | null
  }
  escala: {
    id: string
    salarioBasico: Prisma.Decimal
    vigenciaDesde: Date
  } | null
  convenio: {
    id: string
    divisor: number
    porcentajePresentismo: Prisma.Decimal
    basePresentismo: string
    cuotaSindical: Prisma.Decimal
    cuotaSolidaria: Prisma.Decimal
    tramosAntiguedad: TramoAntiguedad[]
  }
  parametros: {
    id: string
    jubilacionEmpleado: Prisma.Decimal
    inssjpEmpleado: Prisma.Decimal
    obraSocialEmpleado: Prisma.Decimal
    jubilacionPatronal: Prisma.Decimal
    asignacionesFamiliares: Prisma.Decimal
    fondoDesempleo: Prisma.Decimal
    inssjpPatronal: Prisma.Decimal
    obraSocialPatronal: Prisma.Decimal
    topeMaximoImponible: Prisma.Decimal | null
  }
  novedades: Array<{
    tipo: string
    cantidad: Prisma.Decimal | null
    importe: Prisma.Decimal | null
    descripcion: string | null
  }>
  fechaCorte: Date
  tipoPeriodo?: 'MENSUAL' | 'SAC_JUNIO' | 'SAC_DICIEMBRE'
  sacDatos?: {
    mejorRemuneracion: Prisma.Decimal
    diasTrabajados: number
    diasSemestre: number
    semestre: '1er' | '2do'
  }
}

export interface ItemLiquidacion {
  codigo: string
  descripcion: string
  tipo: 'HABER' | 'DEDUCCION' | 'INFORMATIVO'
  cantidad?: Prisma.Decimal
  valorUnitario?: Prisma.Decimal
  importe: Prisma.Decimal
  orden: number
}

export interface ResultadoCalculo {
  items: ItemLiquidacion[]
  totalHaberes: Prisma.Decimal
  totalDeducciones: Prisma.Decimal
  totalContribPatronal: Prisma.Decimal
  neto: Prisma.Decimal
  snapshotConvenio: object
  snapshotParametros: object
  snapshotEscala: object | null
}

const D = (val: number | string | Prisma.Decimal) => new Prisma.Decimal(val)
const ZERO = D(0)

@Injectable()
export class CalculadorService {
  calcular(ctx: ContextoCalculo): ResultadoCalculo {
    if (ctx.tipoPeriodo === 'SAC_JUNIO' || ctx.tipoPeriodo === 'SAC_DICIEMBRE') {
      return this.calcularSAC(ctx)
    }

    const items: ItemLiquidacion[] = []
    let orden = 1

    const haber = (codigo: string, descripcion: string, importe: Prisma.Decimal, cantidad?: Prisma.Decimal, valorUnitario?: Prisma.Decimal) => {
      items.push({ codigo, descripcion, tipo: 'HABER', cantidad, valorUnitario, importe, orden: orden++ })
    }
    const deduccion = (codigo: string, descripcion: string, importe: Prisma.Decimal) => {
      items.push({ codigo, descripcion, tipo: 'DEDUCCION', importe, orden: orden++ })
    }
    const informativo = (codigo: string, descripcion: string, importe: Prisma.Decimal) => {
      items.push({ codigo, descripcion, tipo: 'INFORMATIVO', importe, orden: orden++ })
    }

    const { convenio, parametros, novedades, fechaCorte, empleado, escala } = ctx

    // ── 1. Sueldo básico ─────────────────────────────────────────────────────
    const basico = escala?.salarioBasico ?? ZERO
    if (basico.gt(ZERO)) {
      haber('001', 'Sueldo básico', basico)
    }

    // ── 2. Antigüedad ────────────────────────────────────────────────────────
    const aniosServicio = differenceInYears(fechaCorte, empleado.fechaIngreso)
    const pctAntiguedad = this.calcularPctAntiguedad(aniosServicio, convenio.tramosAntiguedad)
    const antiguedad = basico.mul(pctAntiguedad).div(100).toDecimalPlaces(2)
    if (antiguedad.gt(ZERO)) {
      haber('002', `Antigüedad (${aniosServicio} años, ${pctAntiguedad}%)`, antiguedad)
    }

    // ── 3. Presentismo ───────────────────────────────────────────────────────
    const tieneFaltasInjustificadas = novedades.some(
      (n) => n.tipo === 'AUSENCIA_INJUSTIFICADA',
    )
    let presentismo = ZERO
    if (!tieneFaltasInjustificadas) {
      const basePresentismo =
        convenio.basePresentismo === 'BASICO_MAS_ANTIGUEDAD'
          ? basico.add(antiguedad)
          : basico
      presentismo = basePresentismo.mul(convenio.porcentajePresentismo).div(100).toDecimalPlaces(2)
      if (presentismo.gt(ZERO)) {
        haber('003', `Presentismo (${convenio.porcentajePresentismo}%)`, presentismo)
      }
    }

    // ── 4. Total remunerativo base (para cálculo de HE y descuentos) ─────────
    let remunerativoBase = basico.add(antiguedad).add(presentismo)

    // ── 5. Horas extras ──────────────────────────────────────────────────────
    const valorHora = basico.div(convenio.divisor).div(8).toDecimalPlaces(6)

    for (const nov of novedades.filter((n) => n.tipo === 'HORA_EXTRA_50' && n.cantidad?.gt(ZERO))) {
      const cantidad = nov.cantidad!
      const importe = valorHora.mul(cantidad).mul(D('1.5')).toDecimalPlaces(2)
      haber('010', `Horas extras 50% (${cantidad} hs)`, importe, cantidad, valorHora.mul(D('1.5')).toDecimalPlaces(4))
      remunerativoBase = remunerativoBase.add(importe)
    }

    for (const nov of novedades.filter((n) => n.tipo === 'HORA_EXTRA_100' && n.cantidad?.gt(ZERO))) {
      const cantidad = nov.cantidad!
      const importe = valorHora.mul(cantidad).mul(D('2')).toDecimalPlaces(2)
      haber('011', `Horas extras 100% (${cantidad} hs)`, importe, cantidad, valorHora.mul(D('2')).toDecimalPlaces(4))
      remunerativoBase = remunerativoBase.add(importe)
    }

    // ── 6. Vacaciones ────────────────────────────────────────────────────────
    for (const nov of novedades.filter((n) => n.tipo === 'VACACIONES' && n.cantidad?.gt(ZERO))) {
      const dias = nov.cantidad!
      const valorDia = basico.div(25).toDecimalPlaces(6)
      const importe = valorDia.mul(dias).toDecimalPlaces(2)
      haber('020', `Vacaciones (${dias} días)`, importe, dias, valorDia.toDecimalPlaces(4))
    }

    // ── 7. Descuentos por ausencias injustificadas ───────────────────────────
    const ausDias = novedades
      .filter((n) => n.tipo === 'AUSENCIA_INJUSTIFICADA' && n.cantidad?.gt(ZERO))
      .reduce((acc, n) => acc.add(n.cantidad!), ZERO)

    if (ausDias.gt(ZERO)) {
      const valorDia = remunerativoBase.div(25).toDecimalPlaces(6)
      const descAus = valorDia.mul(ausDias).toDecimalPlaces(2)
      deduccion('050', `Descuento ausencias injustificadas (${ausDias} días)`, descAus)
    }

    // ── 8. Base imponible ────────────────────────────────────────────────────
    let baseImponible = remunerativoBase
    if (ausDias.gt(ZERO)) {
      const valorDia = remunerativoBase.div(25).toDecimalPlaces(6)
      baseImponible = remunerativoBase.sub(valorDia.mul(ausDias)).toDecimalPlaces(2)
    }
    if (parametros.topeMaximoImponible?.gt(ZERO)) {
      baseImponible = Prisma.Decimal.min(baseImponible, parametros.topeMaximoImponible)
    }

    // ── 9. Aportes del trabajador ────────────────────────────────────────────
    const jubilacion = baseImponible.mul(parametros.jubilacionEmpleado).div(100).toDecimalPlaces(2)
    deduccion('060', `Jubilación (${parametros.jubilacionEmpleado}%)`, jubilacion)

    const pami = baseImponible.mul(parametros.inssjpEmpleado).div(100).toDecimalPlaces(2)
    deduccion('061', `PAMI / INSSJP (${parametros.inssjpEmpleado}%)`, pami)

    const obraSocial = baseImponible.mul(parametros.obraSocialEmpleado).div(100).toDecimalPlaces(2)
    deduccion('062', `Obra social (${parametros.obraSocialEmpleado}%)`, obraSocial)

    const cuotaSindical = remunerativoBase.mul(convenio.cuotaSindical).div(100).toDecimalPlaces(2)
    if (cuotaSindical.gt(ZERO)) {
      deduccion('063', `Cuota sindical SUETRA (${convenio.cuotaSindical}%)`, cuotaSindical)
    }

    const cuotaSolidaria = remunerativoBase.mul(convenio.cuotaSolidaria).div(100).toDecimalPlaces(2)
    if (cuotaSolidaria.gt(ZERO)) {
      deduccion('064', `Cuota solidaria (${convenio.cuotaSolidaria}%)`, cuotaSolidaria)
    }

    // ── 10. Adelantos y embargos ─────────────────────────────────────────────
    for (const nov of novedades.filter((n) => n.tipo === 'ADELANTO' && (n.importe?.gt(ZERO) ?? false))) {
      deduccion('070', nov.descripcion ?? 'Adelanto de sueldo', nov.importe!)
    }

    for (const nov of novedades.filter((n) => n.tipo === 'EMBARGO' && (n.importe?.gt(ZERO) ?? false))) {
      deduccion('071', nov.descripcion ?? 'Embargo judicial', nov.importe!)
    }

    for (const nov of novedades.filter((n) => n.tipo === 'SUSPENSION' && n.cantidad?.gt(ZERO))) {
      const valorDia = remunerativoBase.div(25).toDecimalPlaces(6)
      const descSusp = valorDia.mul(nov.cantidad!).toDecimalPlaces(2)
      deduccion('072', nov.descripcion ?? `Suspensión (${nov.cantidad} días)`, descSusp)
    }

    // ── 11. Contribuciones patronales (informativo) ──────────────────────────
    const pctPatronal = parametros.jubilacionPatronal
      .add(parametros.asignacionesFamiliares)
      .add(parametros.fondoDesempleo)
      .add(parametros.inssjpPatronal)
      .add(parametros.obraSocialPatronal)

    const contribPatronal = baseImponible.mul(pctPatronal).div(100).toDecimalPlaces(2)
    informativo('090', `Contribuciones patronales (${pctPatronal}%)`, contribPatronal)

    // ── Totales ──────────────────────────────────────────────────────────────
    const totalHaberes = items
      .filter((i) => i.tipo === 'HABER')
      .reduce((acc, i) => acc.add(i.importe), ZERO)
      .toDecimalPlaces(2)

    const totalDeducciones = items
      .filter((i) => i.tipo === 'DEDUCCION')
      .reduce((acc, i) => acc.add(i.importe), ZERO)
      .toDecimalPlaces(2)

    const neto = totalHaberes.sub(totalDeducciones).toDecimalPlaces(2)

    return {
      items,
      totalHaberes,
      totalDeducciones,
      totalContribPatronal: contribPatronal,
      neto,
      snapshotConvenio: {
        id: convenio.id,
        divisor: convenio.divisor,
        porcentajePresentismo: convenio.porcentajePresentismo,
        basePresentismo: convenio.basePresentismo,
        cuotaSindical: convenio.cuotaSindical,
        cuotaSolidaria: convenio.cuotaSolidaria,
        tramosAntiguedad: convenio.tramosAntiguedad,
      },
      snapshotParametros: {
        id: parametros.id,
        jubilacionEmpleado: parametros.jubilacionEmpleado,
        inssjpEmpleado: parametros.inssjpEmpleado,
        obraSocialEmpleado: parametros.obraSocialEmpleado,
        jubilacionPatronal: parametros.jubilacionPatronal,
        asignacionesFamiliares: parametros.asignacionesFamiliares,
        fondoDesempleo: parametros.fondoDesempleo,
        inssjpPatronal: parametros.inssjpPatronal,
        obraSocialPatronal: parametros.obraSocialPatronal,
        topeMaximoImponible: parametros.topeMaximoImponible,
      },
      snapshotEscala: escala
        ? { id: escala.id, salarioBasico: escala.salarioBasico, vigenciaDesde: escala.vigenciaDesde }
        : null,
    }
  }

  private calcularSAC(ctx: ContextoCalculo): ResultadoCalculo {
    const { convenio, parametros, sacDatos, tipoPeriodo } = ctx

    if (!sacDatos) {
      throw new Error('sacDatos es requerido para liquidaciones SAC')
    }

    const items: ItemLiquidacion[] = []
    let orden = 1

    const haber = (codigo: string, descripcion: string, importe: Prisma.Decimal) => {
      items.push({ codigo, descripcion, tipo: 'HABER', importe, orden: orden++ })
    }
    const deduccion = (codigo: string, descripcion: string, importe: Prisma.Decimal) => {
      items.push({ codigo, descripcion, tipo: 'DEDUCCION', importe, orden: orden++ })
    }
    const informativo = (codigo: string, descripcion: string, importe: Prisma.Decimal) => {
      items.push({ codigo, descripcion, tipo: 'INFORMATIVO', importe, orden: orden++ })
    }

    const { mejorRemuneracion, diasTrabajados, diasSemestre } = sacDatos

    // ── 1. SAC bruto ──────────────────────────────────────────────────────────
    const sacBruto = mejorRemuneracion
      .mul('0.5')
      .mul(diasTrabajados)
      .div(diasSemestre)
      .toDecimalPlaces(2)

    const label = tipoPeriodo === 'SAC_JUNIO' ? '1er' : '2do'
    haber(
      '100',
      `SAC ${label} semestre (mejor rem. $${mejorRemuneracion.toFixed(2)}, ${diasTrabajados}/${diasSemestre} días)`,
      sacBruto,
    )

    // ── 2. Base imponible con tope ────────────────────────────────────────────
    let baseImponible = sacBruto
    if (parametros.topeMaximoImponible?.gt(ZERO)) {
      baseImponible = Prisma.Decimal.min(sacBruto, parametros.topeMaximoImponible)
    }

    // ── 3. Aportes del trabajador ─────────────────────────────────────────────
    const jubilacion = baseImponible.mul(parametros.jubilacionEmpleado).div(100).toDecimalPlaces(2)
    deduccion('160', `Jubilación SAC (${parametros.jubilacionEmpleado}%)`, jubilacion)

    const pami = baseImponible.mul(parametros.inssjpEmpleado).div(100).toDecimalPlaces(2)
    deduccion('161', `PAMI SAC (${parametros.inssjpEmpleado}%)`, pami)

    const obraSocial = baseImponible.mul(parametros.obraSocialEmpleado).div(100).toDecimalPlaces(2)
    deduccion('162', `Obra social SAC (${parametros.obraSocialEmpleado}%)`, obraSocial)

    const cuotaSindical = sacBruto.mul(convenio.cuotaSindical).div(100).toDecimalPlaces(2)
    if (cuotaSindical.gt(ZERO)) {
      deduccion('163', `Cuota sindical SAC (${convenio.cuotaSindical}%)`, cuotaSindical)
    }

    // ── 4. Contribuciones patronales (informativo) ────────────────────────────
    const pctPatronal = parametros.jubilacionPatronal
      .add(parametros.asignacionesFamiliares)
      .add(parametros.fondoDesempleo)
      .add(parametros.inssjpPatronal)
      .add(parametros.obraSocialPatronal)

    const contribPatronal = baseImponible.mul(pctPatronal).div(100).toDecimalPlaces(2)
    informativo('190', `Contribuciones patronales SAC (${pctPatronal}%)`, contribPatronal)

    // ── Totales ───────────────────────────────────────────────────────────────
    const totalHaberes = items
      .filter((i) => i.tipo === 'HABER')
      .reduce((acc, i) => acc.add(i.importe), ZERO)
      .toDecimalPlaces(2)

    const totalDeducciones = items
      .filter((i) => i.tipo === 'DEDUCCION')
      .reduce((acc, i) => acc.add(i.importe), ZERO)
      .toDecimalPlaces(2)

    const neto = totalHaberes.sub(totalDeducciones).toDecimalPlaces(2)

    return {
      items,
      totalHaberes,
      totalDeducciones,
      totalContribPatronal: contribPatronal,
      neto,
      snapshotConvenio: {
        id: convenio.id,
        divisor: convenio.divisor,
        porcentajePresentismo: convenio.porcentajePresentismo,
        basePresentismo: convenio.basePresentismo,
        cuotaSindical: convenio.cuotaSindical,
        cuotaSolidaria: convenio.cuotaSolidaria,
        tramosAntiguedad: convenio.tramosAntiguedad,
      },
      snapshotParametros: {
        id: parametros.id,
        jubilacionEmpleado: parametros.jubilacionEmpleado,
        inssjpEmpleado: parametros.inssjpEmpleado,
        obraSocialEmpleado: parametros.obraSocialEmpleado,
        jubilacionPatronal: parametros.jubilacionPatronal,
        asignacionesFamiliares: parametros.asignacionesFamiliares,
        fondoDesempleo: parametros.fondoDesempleo,
        inssjpPatronal: parametros.inssjpPatronal,
        obraSocialPatronal: parametros.obraSocialPatronal,
        topeMaximoImponible: parametros.topeMaximoImponible,
      },
      snapshotEscala: null,
    }
  }

  static calcularDiasTrabajados(
    fechaIngreso: Date,
    inicioSemestre: Date,
    finSemestre: Date,
    novedades: Array<{ tipo: string; cantidad: Prisma.Decimal | null }>,
  ): number {
    const inicio = fechaIngreso > inicioSemestre ? fechaIngreso : inicioSemestre
    const dias = differenceInCalendarDays(finSemestre, inicio) + 1

    const ausencias = novedades
      .filter((n) => n.tipo === 'AUSENCIA_INJUSTIFICADA' || n.tipo === 'SUSPENSION')
      .reduce((acc, n) => acc + (n.cantidad?.toNumber() ?? 0), 0)

    return Math.max(0, dias - ausencias)
  }

  static getRangoSemestre(anio: number, tipo: 'SAC_JUNIO' | 'SAC_DICIEMBRE') {
    if (tipo === 'SAC_JUNIO') {
      return { inicio: new Date(anio, 0, 1), fin: new Date(anio, 5, 30) }
    }
    return { inicio: new Date(anio, 6, 1), fin: new Date(anio, 11, 31) }
  }

  static getDiasSemestre(anio: number, tipo: 'SAC_JUNIO' | 'SAC_DICIEMBRE'): number {
    if (tipo === 'SAC_JUNIO') {
      const esBisiesto = new Date(anio, 1, 29).getMonth() === 1
      return esBisiesto ? 182 : 181
    }
    return 184
  }

  private calcularPctAntiguedad(anios: number, tramos: TramoAntiguedad[]): number {
    if (anios <= 0) return 0
    const tramo = tramos.find(
      (t) =>
        anios >= t.aniosDesde && (t.aniosHasta == null || anios < t.aniosHasta),
    )
    if (!tramo) return 0
    return tramo.porcentaje * anios
  }
}
