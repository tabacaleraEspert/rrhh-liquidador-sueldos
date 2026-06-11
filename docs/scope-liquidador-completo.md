# Scope — Liquidador de Sueldos Completo
## Tabacalera Espert S.A.

> **Contexto:** Este documento define el alcance del sistema cuando reemplaza completamente
> a Bejerman en el proceso de liquidación de sueldos. La app pasa de ser un "conector"
> a ser el sistema de registro, cálculo, cumplimiento y pago.

> **Pendientes y gestiones necesarias:**
> Ver [`docs/pendientes.md`](pendientes.md) — [PDF](pendientes.pdf)
> Contiene el detalle de cada bloqueante, quién debe resolverlo y qué se implementa una vez desbloqueado.

---

## Qué cambia respecto al plan original

| Concepto | Plan original | Scope nuevo |
|---|---|---|
| Cálculo de haberes | Bejerman | **Esta app** |
| Deducciones empleado | Bejerman | **Esta app** |
| Aportes patronales | Bejerman | **Esta app** |
| F.931 / AFIP | Bejerman | **Esta app** |
| Libro de Sueldos Digital | Bejerman | **Esta app** |
| Retención ganancias | Bejerman | **Esta app** |
| Recibos PDF | Bejerman → Humand | **Esta app** → Humand |
| Pago bancario | Bejerman | **Esta app** |

---

## Módulos del sistema

### MÓDULO 1 — Datos maestros
Todo lo que no cambia período a período.

- **Empleados** — legajo, CUIL, categoría, fecha ingreso, banco/CBU, obra social
- **Categorías CCT 410/05** — códigos, nombres, descripción
- **Escalas salariales** — importe por categoría + fecha de vigencia (se actualiza con paritarias)
- **Tabla de antigüedad** — porcentajes por tramo (según CCT)
- **Adicionales fijos** — turno nocturno, rotativo, y otros propios de Espert
- **Feriados** — nacionales + provinciales Buenos Aires (cargados por año)
- **Parámetros CCT** — % sindicato, divisor (200 días), reglas de presentismo
- **Parámetros AFIP** — alícuotas aportes/contribuciones, mínimos ganancias (se actualizan por resolución)
- **Obras sociales** — tabla de obras sociales registradas (para F.931)
- **ART** — alícuota contratada

---

### MÓDULO 2 — Novedades del período
Lo que ocurre en el mes 26→25 y afecta el sueldo.

Fuente principal: **Humand API** (automático)
- Ausencias con certificado médico
- Ausencias injustificadas (detectadas por gap en fichada)
- Licencias especiales (matrimonio, fallecimiento familiar, etc.)
- Vacaciones gozadas

Entrada manual (por RRHH en esta app)
- Horas extras trabajadas (con fecha y tipo: 50%/100%)
- Adelantos de sueldo
- Embargos judiciales
- Sanciones / suspensiones
- Ingresos y egresos del período (altas y bajas)
- Ajustes varios

---

### MÓDULO 3 — Motor de cálculo (corazón del sistema)

#### 3.1 Haberes (lo que gana el empleado)

| Concepto | Cálculo |
|---|---|
| Sueldo básico | Escala vigente × categoría |
| Antigüedad | % sobre básico según tramos CCT (cada 1, 3, 5... años) |
| Presentismo | % sobre básico, se pierde si hay X ausencias en el mes |
| Horas extras 50% | (Sueldo básico / 200 / 8) × 1.5 × cantidad |
| Horas extras 100% | (Sueldo básico / 200 / 8) × 2 × cantidad |
| Adicional turno | % o monto fijo según categoría/turno asignado |
| SAC (aguinaldo) | ½ del mejor mes del semestre (jun/dic) |
| Vacaciones | Días × (sueldo mensual / 25) |
| Otros adicionales | Según convenio o acuerdo interno |

#### 3.2 Deducciones del empleado

| Concepto | Alícuota |
|---|---|
| Jubilación | 11% sobre remuneración bruta |
| Obra social (empleado) | 3% sobre remuneración bruta |
| INSSJP / PAMI | 3% sobre remuneración bruta |
| Sindicato SUETRA | % según CCT 410/05 *(confirmar)* |
| Cuota solidaria | % según CCT *(si aplica)* |
| Retención ganancias | Calculado según tramo + deducciones personales |
| Adelantos / embargos | Monto fijo según novedad |

#### 3.3 Aportes patronales (lo que paga la empresa)

| Concepto | Alícuota |
|---|---|
| Jubilación patronal | 16% |
| Asignaciones familiares | 4.44% |
| Fondo Nacional Empleo | 0.89% |
| INSSJP patronal | 1.5% |
| Obra social (empleador) | 6% |
| ART | Alícuota contratada |

---

### MÓDULO 4 — Períodos y liquidación

- Crear período (26 del mes anterior → 25 del actual)
- Calcular liquidación masiva (todos los activos del período)
- Recalcular individual (cuando entra una novedad tarde)
- Vista previa antes de cerrar
- Cierre del período → queda bloqueado, genera los documentos

---

### MÓDULO 5 — Recibos digitales

- Generación PDF por empleado con formato legal (LCT Art. 140)
- Publicación en Humand Documents (el empleado lo descarga y firma digitalmente)
- Archivo histórico en la app
- Reenvío individual si el empleado no confirmó

---

### MÓDULO 6 — Cumplimiento AFIP

#### 6.1 F.931 — DDJJ mensual de aportes y contribuciones
- Archivo para SiAp/Sicoss con aportes de cada empleado
- Detalle por empleado: remuneración, aportes, contribuciones, obra social
- Exportación en formato AFIP (.txt con estructura fija)

#### 6.2 Libro de Sueldos Digital (LSD)
- Obligatorio desde 2018 (RG AFIP 3781)
- Subida mensual a AFIP con el detalle de cada liquidación
- Reemplaza el libro físico de sueldos

#### 6.3 Retención Ganancias 4ta categoría
- Cálculo mensual de retención acumulada
- Informativo anual F.649 / SIRADIG
- Se actualiza con cada resolución AFIP (cambia mínimo no imponible, deducciones)
- *(Decidir: MVP informativo o con cálculo completo)*

---

### MÓDULO 7 — Pago bancario

- Generación del archivo de acreditación de haberes
- Formato específico por banco *(confirmar banco de Espert)*
- Incluye: CUIL, CBU, importe neto por empleado
- Se sube al homebanking empresarial para el pago masivo

---

### MÓDULO 8 — Reportes y consultas

- Costo laboral total del período (empresa)
- Nómina con detalle por empleado
- Comparativo mes a mes
- Reporte de ausentismo
- Resumen obra social (para la prepaga)
- Historial completo de cada empleado
- Exportación a Excel para contaduría

---

## Fases de implementación propuestas

```
FASE 0 (hecho) ──── Scaffold + Empleados + UI shell
FASE 1 (hecho) ──── Datos maestros (categorías, escalas, CCT)
FASE 2 (hecho) ──── Motor de cálculo + Novedades
FASE 3 ──────────── Recibos PDF + Exportaciones fiscales
  3.1 (hecho) ───── Recibos PDF (LCT Art. 140, pdfkit)
  3.2 (bloqueado) ─ Exportación Bejerman (falta TXT ejemplo de Fernando)
  3.3 (hecho) ───── F.931 — archivo SiAp/SICOSS (aportes y contribuciones)
FASE 4 ──────────── Integración ARCA/AFIP
  4.1 (hecho) ───── Libro de Sueldos Digital (RG 3781 — subida mensual a AFIP)
  4.2 (bloqueado) ─ SIRADIG — consulta deducciones declaradas por empleado
  4.3 (bloqueado) ─ Retención Ganancias 4ta categoría + F.649 anual
  4.4 (hecho) ───── Validación CUIL (algoritmo local — dígito verificador)
FASE 5 ──────────── Pago bancario (archivo acreditación haberes por banco)
FASE 6 (hecho) ──── Reportes avanzados + exportación contabilidad
FASE 7 ──────────── TADEVA (segunda empresa, régimen día/hora)
```

---

## Pendientes críticos a resolver

| # | Pregunta | Para quién | Impacto |
|---|---|---|---|
| 1 | ¿Cuáles son los % exactos del sindicato SUETRA (CCT 410/05)? | RRHH / contaduría | Módulo 3 |
| 2 | ¿Tabla de antigüedad actual del CCT? | RRHH | Módulo 3 |
| 3 | ¿Adicionales propios de Espert que no están en el CCT base? | RRHH | Módulo 3 |
| 4 | ¿En qué banco acreditan los sueldos? (Nación, Galicia, otro) | Administración | Módulo 7 |
| 5 | ¿Hay empleados alcanzados por ganancias 4ta? | Contaduría | Módulo 6.3 |
| 6 | ¿Quién hace hoy el F.931 en Bejerman? | Contaduría | Módulo 6.1 |
| 7 | ¿Tienen acceso al LSD en AFIP? ¿Lo sube el estudio contable? | Contaduría | Módulo 6.2 |
| 8 | ¿Cuál es la ART y la alícuota contratada? | Administración | Módulo 3.3 |
| 9 | ¿Los CBU de los empleados están en Bejerman? ¿Cómo los exportamos? | Fernando | Módulo 7 |
| 10 | ¿TADEVA tiene el mismo CCT o régimen diferente? | RRHH | Fase 5 |

---

## Lo que esta app NO haría (scope excluido)

- Integración directa con AFIP (el F.931 se genera y el estudio/contador lo sube manualmente)
- Portal de autoservicio del empleado (usa Humand para eso)
- Gestión de legajos físicos
- Contabilidad / asientos contables (eso sigue en el ERP contable)
- Bejerman: completamente reemplazado y eliminado del proceso
