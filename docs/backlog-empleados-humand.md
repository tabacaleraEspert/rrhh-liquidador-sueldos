# Backlog — Empleados & Integración Humand

> **Scope:** Completar el sync de empleados desde Humand, corregir los datos que llegan mal,
> ampliar el schema con todos los campos disponibles, y construir la vista completa del empleado
> (datos personales + novedades + asistencia).
>
> **Fuera de scope:** motor de liquidación, recibos, exportaciones AFIP.

---

## Estado actual (diagnóstico)

Lo que el sync hace hoy:

| Campo | Fuente Humand | ¿Funciona? |
|-------|--------------|------------|
| nombre / apellido / email | `user.firstName/lastName/email` | ✅ |
| dni | `fields["Legajo"]` ← ⚠️ en realidad es el DNI | ✅ |
| legajo | `user.employeeInternalId` | ✅ |
| cuil | `fields["CUIL"]` (3 chars) → `buildCuil()` | ✅ |
| fechaIngreso / fechaEgreso / activo | `user.hiringDate / terminationDate / status` | ✅ |
| sector | `segmentations["Sector"]` | ✅ |
| turno | `segmentations["Turno"]` | ✅ |
| cargo | `user.position` | ✅ |
| **obraSocial** | `fields["obra social"]` ← **busca en el lugar equivocado** | ❌ null siempre |
| **categoría** | — no se sincroniza | ❌ |
| **fechaNacimiento** | `user.birthdate` — no está en schema | ❌ |
| **telefono** | `user.phoneNumber` — no está en schema | ❌ |
| **diasVacaciones** | `segmentations["Licencias"]` — no se captura | ❌ |
| **jerarquia** | `segmentations["Jerarquía"]` — no se captura | ❌ |

---

## FASE A — Corregir y completar el sync

### A1 — Fix: Obra Social viene de segmentations, no de fields

El dato real de producción:
```json
{ "group": "Obra Social", "item": "OSPIT" }
```

Cambio puntual en `EmpleadosService.syncFromHumand()`:
```typescript
// ❌ hoy
obraSocial: getField(user, 'obra social'),

// ✅ corrección
obraSocial: getSegmentation(user, 'Obra Social') ?? getField(user, 'obra social'),
```
El fallback a `getField` cubre el caso de que algún empleado lo tenga en fields.

**Archivos:** `empleados.service.ts`

---

### A2 — Confirmar nombre del campo Categoría en Humand

Del dato real sabemos que existen estos grupos de segmentación:
- `Sector`, `Jerarquía`, `Turno`, `Licencias`, `Obra Social`

Pero no tenemos confirmación de si la Categoría CCT (1, 2, 3… 8) se llama `"Categoría"`,
`"Jerarquía"`, o viene por otro campo. Necesitamos hacer un dump de la API con un empleado
que tenga categoría asignada para confirmarlo.

**Acción:** Log de todos los `fields[]` y `segmentations[]` de la primera página del sync
(ya existe el `logger.debug` en `HumandService.getAllUsers()` — habilitar en dev y revisar).

**Bloqueante para:** A3-cat.

---

### A3 — Expandir schema Prisma con campos faltantes

Nueva migración que agrega:

```prisma
model Empleado {
  // ... campos actuales ...

  // Nuevos
  fechaNacimiento DateTime? @db.Date
  telefono        String?
  foto            String?   // URL profileImage de Humand
  diasVacaciones  Int?      // valor numérico de segmentations["Licencias"] (ej: 14)
  jerarquia       String?   // segmentations["Jerarquía"] (ej: "Empleado", "Supervisor")

  // Humand raw (para debug / campos futuros)
  humandFields        Json? // array fields[] completo
  humandSegmentations Json? // array segmentations[] completo
}
```

Guardar los arrays completos en JSON permite usar campos futuros sin nuevas migraciones.

**Archivos:** `prisma/schema.prisma` + nueva migración

---

### A4 — Expandir syncFromHumand con todos los campos

Una vez confirmado el campo Categoría (A2) y la migración aplicada (A3):

```typescript
fechaNacimiento:      user.birthdate ? new Date(user.birthdate) : null,
telefono:             user.phoneNumber ?? null,
foto:                 user.profileImage ?? null,
diasVacaciones:       parseDiasVacaciones(getSegmentation(user, 'Licencias')), // "14 dias" → 14
jerarquia:            getSegmentation(user, 'Jerarquía') ?? null,
humandFields:         user.fields ?? [],
humandSegmentations:  user.segmentations ?? [],
```

Helper `parseDiasVacaciones`: extrae el número de un string como `"Vacaciones 14 dias"`.

**Archivos:** `empleados.service.ts`

---

### A5 — Sync de Categoría (match nombre → Categoria en DB)

Una vez confirmado el nombre del grupo en Humand:

```typescript
const categoriaNombre = getSegmentation(user, 'Categoría') // ← confirmar nombre
const categoria = categoriaNombre
  ? await this.prisma.categoria.findFirst({
      where: { nombre: { contains: categoriaNombre, mode: 'insensitive' } },
    })
  : null

data.categoriaId = categoria?.id ?? null
```

Si no hay match, queda `null` (el RRHH lo asigna manualmente como hoy).

**Archivos:** `empleados.service.ts`
**Depende de:** A2, A3

---

## FASE B — Vista detalle del empleado

### B1 — Endpoint enriquecido GET /empleados/:id

El endpoint actual devuelve el empleado con `include: { categoria: true }`.
Extender para devolver también:
- Categoría con su escala vigente
- Conteo de liquidaciones históricas
- Última fecha de sync Humand

```typescript
include: {
  categoria: { include: { escalas: { where: { vigente: true } } } },
  _count: { select: { liquidaciones: true, novedades: true } },
}
```

**Archivos:** `empleados.service.ts`, `empleados.controller.ts`

---

### B2 — EmpleadoDetallePage (nueva ruta `/empleados/:id`)

Vista de ficha completa con tabs:

**Tab "Datos"**
- Avatar / foto (si hay `foto` de Humand)
- Datos personales: nombre, apellido, DNI, CUIL formateado, fecha nac., email, teléfono
- Datos laborales: legajo, fecha ingreso, sector, turno, categoría, jerarquía, obra social, nro afiliado
- Badge activo/inactivo, días de vacaciones configurados en Humand
- Botón "Editar" → modal `UpdateEmpleadoDto` existente

**Tab "Humand raw"** _(solo ADMIN/RRHH)_
- Tabla con todos los `fields[]` y `segmentations[]` tal como llegaron de Humand
- Sirve para debugging y para detectar campos nuevos que no se están mapeando

En la `EmpleadosPage` existente: cada fila tiene link a `/empleados/:id` (click en nombre o botón "Ver").

**Archivos:** `EmpleadoDetallePage.tsx` (nuevo), `EmpleadosPage.tsx` (agregar link)

---

## FASE C — Novedades y asistencia en la ficha del empleado

### C1 — Tab "Novedades" en EmpleadoDetallePage

Listado de todas las novedades del empleado, filtrable por período:
- Tipo, cantidad/importe, origen (MANUAL / HUMAND), período al que pertenece
- Sin edición desde acá (el ABM sigue en `PeriodoDetallePage`)

**Archivos:** `EmpleadoDetallePage.tsx`, `empleados.controller.ts` (nuevo endpoint `GET /empleados/:id/novedades?periodoId=`)

---

### C2 — Tab "Asistencia" en EmpleadoDetallePage

Llama a `GET /time-tracking/entries` de Humand para el período seleccionado
y muestra por día:

| Fecha | Check-in | Check-out | Horas trabajadas | Estado |
|-------|----------|-----------|-----------------|--------|
| 26/05 | 13:50 | 22:01 | 8h 11m | Normal |
| 27/05 | — | — | — | Sin fichaje |

- Los tiempos se muestran en hora local AR (UTC-3)
- "Sin fichaje" en días hábiles (no feriados) → resaltado en amber
- Sin fichaje en feriado → gris / normal
- Resumen al pie: días fichados / días hábiles del período

**Nota:** esta consulta va directo a Humand API en tiempo real (no se guarda en DB).
Solo aplica a empleados con `humandId` asignado.

**Archivos:** `EmpleadoDetallePage.tsx`, nuevo endpoint `GET /empleados/:id/asistencia?periodoId=` en controller (delega a `HumandService`)

---

## Resumen de fases y orden sugerido

```
FASE A (sync correcto)
  A1 ─── Fix obra social          → 30 min   — cambio de 1 línea, impacto inmediato
  A2 ─── Confirmar campo Categoría → 1 h     — solo investigación (log + revisar)
  A3 ─── Migración schema         → 1 h      — prisma migrate
  A4 ─── Sync campos nuevos       → 1 h      — depende A3
  A5 ─── Sync categoría           → 1 h      — depende A2 + A3

FASE B (vista del empleado)
  B1 ─── Endpoint enriquecido     → 30 min
  B2 ─── EmpleadoDetallePage      → 3–4 h

FASE C (novedades + asistencia)
  C1 ─── Tab Novedades            → 2 h      — depende B2
  C2 ─── Tab Asistencia           → 3 h      — depende B2
```

**Orden de implementación recomendado:** A1 → A2 → A3 → A4/A5 (en paralelo) → B1 → B2 → C1 → C2

---

## Decisiones abiertas

| # | Pregunta | Para quién |
|---|----------|------------|
| 1 | ¿Cómo se llama el grupo de Categoría CCT en Humand? (confirmar con log) | Sistemas |
| 2 | ¿Hay empleados con datos en `fields["obra social"]` o siempre está en segmentations? | Prueba real |
| 3 | ¿El tab Asistencia aplica solo a planta o también a administrativos sin kiosk? | RRHH |
