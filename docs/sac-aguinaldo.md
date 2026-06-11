# SAC — Sueldo Anual Complementario (Aguinaldo)

> Estado: ⏳ PENDIENTE DE IMPLEMENTACIÓN
> Base legal: LCT Art. 121–123 | CCT 410/05 (SUETRA): mismo tratamiento que LCT

---

## 1. Concepto

El SAC es una remuneración obligatoria equivalente al 50% de la **mayor remuneración mensual bruta** devengada en el semestre. Se paga dos veces al año:

| Cuota | Período del semestre | Fecha de pago |
|---|---|---|
| 1ra (SAC_JUNIO) | Enero – Junio | Hasta el 30 de junio |
| 2da (SAC_DICIEMBRE) | Julio – Diciembre | Hasta el 31 de diciembre |

---

## 2. Fórmula

```
SAC = mejorRemuneracionBruta × 0.50 × (diasTrabajadosSemestre / diasTotalesSemestre)
```

### Definiciones

- **`mejorRemuneracionBruta`** — el `totalHaberes` más alto entre las liquidaciones mensuales del empleado en el semestre. Se toma el bruto total (básico + antigüedad + presentismo + HE + demás haberes), sin restar deducciones.
- **`diasTrabajadosSemestre`** — días calendarios efectivamente trabajados en el semestre (ausencias injustificadas y suspensiones se descuentan; vacaciones y licencias con goce de sueldo *no* se descuentan).
- **`diasTotalesSemestre`** — días calendarios del semestre:
  - 1er semestre (ene–jun): 181 días (año normal) / 182 (bisiesto en años divisibles por 4 donde feb tiene 29 días, ej: 2024)
  - 2do semestre (jul–dic): 184 días

### Caso de empleado con semestre completo

Si el empleado trabajó todo el semestre, el factor de proporcionalidad es 1:
```
SAC = mejorRemuneracionBruta × 0.50
```

### Caso proporcional

Empleado ingresado en marzo (semestre de 6 meses = ~181 días), con ingreso el 1/3 → trabajó 4 meses (~122 días):
```
SAC = mejorRemuneracion × 0.50 × (122 / 181) ≈ SAC × 0.674
```

---

## 3. Aportes y contribuciones

El SAC **es remunerativo** — aplica exactamente el mismo esquema de descuentos y contribuciones que el sueldo mensual:

| Concepto | % | Base |
|---|---|---|
| Jubilación empleado | 11% | SAC bruto (con tope imponible) |
| PAMI / INSSJP empleado | 3% | SAC bruto (con tope imponible) |
| Obra social empleado | 3% | SAC bruto (con tope imponible) |
| Cuota sindical SUETRA | 2.5% | SAC bruto |
| Jubilación patronal | 16% | SAC bruto (con tope) |
| INSSJP patronal | 1.5% | SAC bruto (con tope) |
| Obra social patronal | 6% | SAC bruto (con tope) |
| Asignaciones familiares | 4.44% | SAC bruto (con tope) |
| Fondo desempleo | 0.89% | SAC bruto (con tope) |

> El presentismo **no aplica** en el período SAC (solo existe en la liquidación mensual).
> La antigüedad ya está incluida en la `mejorRemuneracionBruta` tomada del mes mensual.

---

## 4. SAC proporcional al egreso

Cuando un empleado se desvincula fuera de una cuota SAC, se le debe pagar el SAC proporcional al tiempo trabajado en el semestre en curso. Este caso se maneja como una **novedad de tipo `SAC_PROPORCIONAL`** en la liquidación final del empleado.

> Fuera del alcance del MVP — ver TADEVA y liquidación final (Fase futura).

---

## 5. Plan de implementación

### 5.1 Cambios en el backend

**`ContextoCalculo`** (`calculador.service.ts`) — agregar campo:
```ts
tipoPeriodo: 'MENSUAL' | 'SAC_JUNIO' | 'SAC_DICIEMBRE'
```

**`LiquidacionesService.calcularLiquidacion()`** — antes de llamar al calculador, si `tipoPeriodo !== 'MENSUAL'`:
1. Determinar el rango del semestre (`fechaInicioSemestre`, `fechaFinSemestre`)
2. Consultar todas las `Liquidacion` del empleado en ese rango con estado `CALCULADO` o `CERRADO`
3. Obtener `mejorRemuneracion = max(liq.totalHaberes)` de ese rango
4. Calcular `diasTrabajadosSemestre` desde `empleado.fechaIngreso` y novedades de ausencias/suspensiones
5. Pasar estos datos en el contexto al calculador

**`CalculadorService.calcular()`** — detectar `tipoPeriodo` y bifurcar:
```ts
if (ctx.tipoPeriodo === 'SAC_JUNIO' || ctx.tipoPeriodo === 'SAC_DICIEMBRE') {
  return this.calcularSAC(ctx)
}
// ... pipeline mensual actual
```

**`calcularSAC(ctx)`** — pipeline SAC:
```ts
private calcularSAC(ctx: ContextoCalculo): ResultadoCalculo {
  // 1. SAC bruto
  const sacBruto = ctx.sacDatos.mejorRemuneracion
    .mul('0.5')
    .mul(ctx.sacDatos.diasTrabajados)
    .div(ctx.sacDatos.diasSemestre)
    .toDecimalPlaces(2)

  haber('100', `SAC ${semestre} (mejor rem. $${mejorRem}, ${diasTrab}/${diasSem} días)`, sacBruto)

  // 2. Base imponible con tope
  let baseImponible = sacBruto
  if (parametros.topeMaximoImponible?.gt(ZERO)) {
    baseImponible = Prisma.Decimal.min(sacBruto, parametros.topeMaximoImponible)
  }

  // 3. Aportes empleado (mismas alícuotas que mensual)
  deduccion('160', `Jubilación SAC (${parametros.jubilacionEmpleado}%)`, ...)
  deduccion('161', `PAMI SAC (${parametros.inssjpEmpleado}%)`, ...)
  deduccion('162', `Obra social SAC (${parametros.obraSocialEmpleado}%)`, ...)
  if (convenio.cuotaSindical.gt(ZERO))
    deduccion('163', `Cuota sindical SAC (${convenio.cuotaSindical}%)`, ...)

  // 4. Contribuciones patronales (informativo)
  informativo('190', `Contribuciones patronales SAC (${pctPatronal}%)`, ...)
}
```

### 5.2 Datos adicionales en el contexto

Agregar a `ContextoCalculo`:
```ts
sacDatos?: {
  mejorRemuneracion: Prisma.Decimal   // max(totalHaberes) del semestre
  diasTrabajados: number               // días efectivos en el semestre
  diasSemestre: number                 // 181 / 184
  semestre: '1er' | '2do'
}
```

### 5.3 Lógica de días trabajados

```ts
function calcularDiasTrabajados(
  fechaIngreso: Date,
  inicioSemestre: Date,
  finSemestre: Date,
  novedades: Novedad[],
): number {
  const inicio = fechaIngreso > inicioSemestre ? fechaIngreso : inicioSemestre
  const dias = differenceInCalendarDays(finSemestre, inicio) + 1

  const ausencias = novedades
    .filter(n => n.tipo === 'AUSENCIA_INJUSTIFICADA' || n.tipo === 'SUSPENSION')
    .reduce((acc, n) => acc + (n.cantidad?.toNumber() ?? 0), 0)

  return Math.max(0, dias - ausencias)
}
```

### 5.4 Archivos a modificar

| Archivo | Cambio |
|---|---|
| `calculador.service.ts` | Agregar `tipoPeriodo` + `sacDatos` a `ContextoCalculo`; bifurcar en `calcular()`; nuevo método `calcularSAC()` |
| `liquidaciones.service.ts` | En `calcularLiquidacion()`: detectar tipo SAC, consultar liquidaciones del semestre, calcular `mejorRemuneracion` y días trabajados |
| `liquidaciones.controller.ts` | Pasar `periodo.tipo` al servicio (ya disponible en el objeto `periodo`) |

### 5.5 Rango del semestre por tipo

```ts
function getRangoSemestre(anio: number, tipo: 'SAC_JUNIO' | 'SAC_DICIEMBRE') {
  if (tipo === 'SAC_JUNIO') {
    return { inicio: new Date(anio, 0, 1), fin: new Date(anio, 5, 30) }  // ene–jun
  }
  return { inicio: new Date(anio, 6, 1), fin: new Date(anio, 11, 31) }   // jul–dic
}
```

---

## 6. Casos borde

| Caso | Comportamiento esperado |
|---|---|
| Empleado sin liquidaciones en el semestre | SAC = 0, loguear warning |
| Empleado ingresado durante el semestre | Proporcional desde la fecha de ingreso |
| Mejor remuneración en mes con HE extraordinarias | Se toma igual — es el máximo bruto real |
| Período SAC calculado antes de que existan todos los mensuales | Advertir en el cálculo; recalcular cuando estén completos |
| Tope ANSES superado | Aplicar `min(sacBruto, topeMaximoImponible)` solo sobre los aportes, no sobre el bruto del recibo |

---

## 7. Impacto en archivos de exportación

- **F.931 (SICOSS):** el SAC se declara como período separado. `F931Service` deberá detectar `tipo === 'SAC_JUNIO' | 'SAC_DICIEMBRE'` y generar el registro con el período correcto (ej: `202606` para el SAC de junio 2026).
- **LSD (RG 3781):** igual que F.931 — período separado, conceptos SAC con sus propios códigos.
- **Recibo:** debe indicar claramente "LIQUIDACIÓN SAC — 1er/2do SEMESTRE [AÑO]" en el encabezado.
- **Excel de reportes:** el `ReportesService` ya separa por períodos; el SAC aparecerá como una fila adicional en el comparativo.
