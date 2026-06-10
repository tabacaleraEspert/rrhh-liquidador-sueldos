# PROGRESO — Liquidador de Sueldos

> Actualizar este archivo con cada avance significativo.
> Formato: ✅ hecho | 🔄 en progreso | ⏳ próximo | ❌ bloqueado | 🔒 fase futura

---

## Estado general: FASE 0 — Scaffold ✅ / Auth ⏳

---

## FASE 0 — Infraestructura base

### 0.1 Monorepo scaffold ✅ (2026-06-10)
- ✅ `pnpm-workspace.yaml` + Turborepo configurados
- ✅ `docker-compose.yml` — PostgreSQL (5433) + Redis (6380)
- ✅ `packages/shared` — tipos compartidos EmpleadoDto, enums
- ✅ `.env.example` con todas las variables necesarias

### 0.2 API — Módulos base ✅ (2026-06-10)
- ✅ NestJS v11 + Prisma v7 configurados
- ✅ `PrismaModule` global
- ✅ `HealthModule` — `GET /api/health`
- ✅ `AuthModule` — login/logout/me con JWT httpOnly cookie
- ✅ `AuthGuard` — verificación de token en todos los endpoints protegidos
- ✅ `UsuariosModule` — CRUD de usuarios del sistema
- ✅ `HumandModule` — cliente Humand API (getAllUsers, getTimeOffRequests, getTimeTrackingEntries)
- ✅ `EmpleadosModule` — CRUD + sync desde Humand
- ✅ Swagger disponible en `/api/docs` (dev only)

### 0.3 Schema Prisma ✅ (2026-06-10)
- ✅ `Usuario` (auth, roles: ADMIN|RRHH|CONSULTA)
- ✅ `Empleado` (con campo `humandId` para sync)
- ✅ `Categoria` + `EscalaSalarial`
- ✅ `Feriado`
- ✅ `PeriodoLiquidacion` + `Liquidacion` + `LiquidacionItem`
- ✅ `Recibo`
- ✅ `ConfigLiquidacion`

### 0.4 Web — Shell UI ✅ (2026-06-10)
- ✅ Vite + React 19 + Tailwind v4 + **DaisyUI v5** configurados
- ✅ Tema custom `espert` (dark, colores corporativos)
- ✅ Font: Geist Variable
- ✅ **Aceternity UI** — `BackgroundBeams` (login), `CardSpotlight` (dashboard)
- ✅ `AuthLayout` + `DashboardLayout` (sidebar con nav)
- ✅ `ProtectedRoute` + Zustand auth store
- ✅ `LoginPage` — formulario con validación
- ✅ `DashboardPage` — 4 cards de stats con CardSpotlight
- ✅ `EmpleadosPage` — tabla con filtros (search, sector, activo) + botón sync Humand

---

## FASE 1 — Datos maestros ⏳

### 1.1 Categorías y escalas salariales ⏳
- ⏳ Importador CSV/Excel de escalas (CCT 410/05)
- ⏳ UI: ABM de categorías
- ⏳ UI: ABM de escalas salariales con vigencia temporal

### 1.2 Feriados ⏳
- ⏳ Carga de feriados anuales (nacionales + provinciales Buenos Aires)
- ⏳ UI: Calendario de feriados

### 1.3 Completar empleados ⏳
- ✅ **CUIL resuelto:** Humand devuelve código de 3 dígitos (ej: `207`) → CUIL = `[0:2]` + DNI + `[2]` → `20-36111222-7`
  - Campo en `HumandUser.cuilCode` — confirmar nombre exacto del campo contra respuesta real de API
  - `buildCuil()` implementado en `EmpleadosService`
  - El sync reporta cuántos empleados quedaron sin CUIL (campo ausente en Humand)
- ⏳ Asignación de categoría por empleado (post-sync Humand)
- ⏳ UI: Edición de empleado (completar datos faltantes)

### 1.4 Config liquidación ⏳
- ⏳ Parámetros CCT: divisor (200), recargos, porcentajes dedicaciones
- ⏳ UI: Pantalla de configuración general

---

## FASE 2 — Motor de liquidación ❌ BLOQUEADO

**Bloqueante #1:** Formato TXT Bejerman — necesita ejemplo real de Fernando.
**Bloqueante #2:** Datos maestros (escalas, categorías) no cargados aún.

### 2.1 Cálculo de haberes ⏳
- ⏳ Servicio `CalculadorService` — haberes según CCT 410/05
  - Sueldo básico (por categoría + escala vigente)
  - Presentismo
  - Horas extras
  - Adicionales (antigüedad, turno, etc.)
- ⏳ Integración tiempo real de time-off Humand (ausencias, vacaciones)
- ⏳ Integración time-tracking Humand (faltas injustificadas por gap en fichada)

### 2.2 Deducciones ⏳
- ⏳ Jubilación (11%)
- ⏳ Obra social (3%)
- ⏳ INSSJP (3%)
- ⏳ Sindicato (según CCT)
- ⏳ Descuentos varios

### 2.3 Períodos ⏳
- ⏳ Crear/abrir período de liquidación
- ⏳ Calcular liquidación masiva (todos los activos)
- ⏳ Recalcular individual
- ⏳ Cierre de período

---

## FASE 3 — Recibos y exportación

### 3.1 Generación de recibos ⏳
- ⏳ PDF de recibo por empleado
- ⏳ Publicación en Humand documents (`folderId` a confirmar)

### 3.2 Exportación Bejerman ❌ BLOQUEADO
- ❌ **BLOQUEANTE CRÍTICO:** Necesita ejemplo real de TXT Bejerman (Fernando)
  - Campos exactos, longitudes, códigos de concepto, encoding
- ⏳ Servicio `BejermanExportService`
- ⏳ UI: Descarga/envío del archivo

---

## FASE 4 — TADEVA 🔒 FUERA DE MVP

- 🔒 Segunda empresa (día/hora)
- 🔒 Período diferente (16–17)
- 🔒 Escala salarial separada

---

## Pendientes / decisiones abiertas

| # | Pendiente | Responsable | Prioridad |
|---|-----------|-------------|-----------|
| 1 | Ejemplo TXT Bejerman | Fernando | 🔵 POSTERGADO (no bloquea MVP) |
| 2 | Confirmar nombre del campo CUIL en respuesta real Humand API | Dario | 🟡 ALTA |
| 3 | ~~Token Humand API~~ ✅ (copiar de rrhh-app-gastos) | — | ✅ RESUELTO |
| 4 | Excel escalas salariales CCT | RRHH | 🟡 ALTA |
| 5 | Feriados 2025/2026 | Dario | 🟡 ALTA |
| 6 | folderId Humand para recibos | RRHH / Humand | 🟠 MEDIA |
| 7 | Usuario admin inicial (seed) | Dario | 🟡 ALTA |

---

## Historial de cambios

| Fecha | Descripción |
|-------|-------------|
| 2026-06-10 | Scaffold inicial: monorepo, API NestJS, schema Prisma, web shell con DaisyUI + Aceternity UI |
