# PROGRESO — Liquidador de Sueldos

> Actualizar este archivo con cada avance significativo.
> Formato: ✅ hecho | 🔄 en progreso | ⏳ próximo | ❌ bloqueado | 🔒 fase futura

---

## Estado general: FASE 4 — Integración ARCA/AFIP 🔄 EN PROGRESO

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

### 1.1 Categorías y escalas salariales ✅ (2026-06-11)
- ✅ `CategoriasModule` — CRUD completo (GET/POST/PATCH/DELETE `/categorias`)
- ✅ `EscalasSalariales` — endpoints anidados (`GET|POST /categorias/:id/escalas`, `DELETE /categorias/:id/escalas/:escalaId`)
- ✅ Cierre automático de escala vigente al agregar una nueva
- ✅ `getVigente()` — método de servicio para obtener escala activa por categoría y fecha
- ✅ Seed con 8 categorías CCT 410/05 de ejemplo + escalas desde 2025-01-01
- ✅ `CategoriasPage` — tabla con expandir/colapsar escalas, badge vigente
- ✅ Modal crear/editar categoría, modal agregar escala
- ✅ Nav item "Categorías" en sidebar, ruta `/categorias`
- ⏳ Importador CSV/Excel de escalas (pendiente hasta tener datos reales)

### 1.2 Feriados ✅ (2026-06-11)
- ✅ `FeriadosModule` — CRUD completo (`GET /feriados?anio=`, `POST`, `DELETE /feriados/:id`)
- ✅ `POST /feriados/bulk` — carga masiva con upsert
- ✅ `POST /feriados/seed/:anio` — auto-carga feriados nacionales de Argentina (2025/2026 hardcodeados)
- ✅ `GET /feriados/anios` — años con datos disponibles
- ✅ Seed: 30 feriados nacionales (2025 + 2026)
- ✅ `FeriadosPage` — grilla por mes, badge tipo (Nacional/Provincial/No laborable), día de la semana
- ✅ Botón "Cargar nacionales [año]" — un clic carga todos los feriados del año
- ✅ Modal agregar feriado manual, delete con hover
- ✅ Nav item "Feriados" en sidebar, ruta `/feriados`

### 1.3 Completar empleados ✅ (2026-06-11)
- ✅ **CUIL resuelto:** `buildCuil()` en `EmpleadosService` — sync reporta empleados sin CUIL
- ✅ `PATCH /empleados/:id` — `UpdateEmpleadoDto` con categoriaId, cuil, obraSocial, cargo, turno, sector, activo
- ✅ UI: Modal edición en `EmpleadosPage` — asignación de categoría, CUIL, obra social, cargo, turno
- ✅ Tabla muestra DNI + CUIL formateado (XX-XXXXXXXX-X), badge "Sin CUIL" / "Sin cat." cuando faltan
- ⚠️ Confirmar nombre exacto del campo CUIL en Humand API (campo `cuil` en el código, pendiente prueba real)

### 1.4 Config liquidación ✅ (2026-06-11)
- ✅ `ConvenioVersion` — parámetros CCT versionados (divisor, % presentismo, base presentismo, cuota sindical, tramos antigüedad)
- ✅ `ParametroPrevisional` — alícuotas AFIP versionadas (aportes empleado + contribuciones patronales + tope imponible)
- ✅ Migración aplicada: `add_convenio_version_and_parametros_previsionales`
- ✅ `ConfiguracionModule` — CRUD + endpoints vigente por fecha
- ✅ Seed: ConvenioVersion 2025-01-01 (placeholder CCT) + ParametroPrevisional 2026 (alícuotas AFIP)
- ✅ `ConfiguracionPage` — dos tabs: "Convenio CCT" y "Parámetros AFIP", tarjeta vigente + historial + modal alta
- ✅ Nav "Configuración" habilitado en sidebar, ruta `/configuracion`

---

## FASE 2 — Motor de liquidación ⚠️ INCOMPLETA (SAC pendiente)

**Desbloqueado:** Datos maestros completados (escalas, categorías, config CCT, parámetros AFIP).

### 2.1 Schema + migración ✅ (2026-06-11)
- ✅ `TipoPeriodo` enum (MENSUAL / SAC_JUNIO / SAC_DICIEMBRE) en `PeriodoLiquidacion`
- ✅ `novedadesHumandSyncedAt` en `PeriodoLiquidacion`
- ✅ `Novedad` model (tipo, cantidad, importe, origen MANUAL/HUMAND, referencia dedup)
- ✅ `TipoNovedad` enum — 10 tipos (HE50, HE100, adelantos, embargos, ausencias, vacaciones, etc.)
- ✅ `totalContribPatronal` + snapshots JSON (convenio/params/escala) en `Liquidacion`
- ✅ `date-fns` instalado en API

### 2.2 Motor de cálculo (backend) ⚠️ PARCIAL (2026-06-11)
- ✅ `CalculadorService` — pipeline CCT 410/05 mensual completo:
  - Básico (por escala vigente a fecha de corte)
  - Antigüedad (tramos escalonados desde `ConvenioVersion.tramosAntiguedad`)
  - Presentismo (con/sin BASICO_MAS_ANTIGUEDAD, se pierde con faltas injustificadas)
  - Horas extras 50% y 100% (`básico / divisor / 8 × recargo × horas`)
  - Vacaciones (`básico / 25 × días`)
  - Descuento por ausencias injustificadas y suspensiones
  - Base imponible con tope ANSES (`topeMaximoImponible`)
  - Deducciones: jubilación 11%, PAMI 3%, OS 3%, cuota sindical, cuota solidaria
  - Adelantos y embargos (monto fijo)
  - Contribuciones patronales (informativo)
- ✅ `LiquidacionesService` — orquesta DB: upsert liquidación + items
- ✅ `NovedadesService` — CRUD novedades + sync Humand time-off (vacaciones/licencias)
- ✅ `LiquidacionesModule` registrado en `AppModule`
- ⏳ **SAC no implementado** — `TipoPeriodo` enum existe (SAC_JUNIO/SAC_DICIEMBRE) pero el `CalculadorService` ignora el tipo de período y ejecuta el pipeline mensual. Ver `docs/sac-aguinaldo.md`.

### 2.3 Endpoints REST ✅ (2026-06-11)
- ✅ `GET /periodos` — listar
- ✅ `POST /periodos` — crear período (infiere tipo por mes)
- ✅ `GET /periodos/:id` — detalle con liquidaciones + items
- ✅ `POST /periodos/:id/calcular` — cálculo masivo todos los activos
- ✅ `POST /periodos/:id/calcular/:empleadoId` — recalcular individual
- ✅ `POST /periodos/:id/cerrar` — cierre inmutable
- ✅ `GET/POST/PATCH/DELETE /periodos/:id/novedades` — CRUD novedades
- ✅ `POST /periodos/:id/novedades/sync-humand` — importar desde Humand

### 2.4 Frontend ✅ (2026-06-11)
- ✅ `PeriodosPage` — lista períodos, modal crear (infiere fechaDesde/Hasta y tipo), navegación
- ✅ `PeriodoDetallePage` — dos tabs (Liquidaciones / Novedades):
  - Stats rápidas (empleados, haberes, deducciones, neto total)
  - Tabla liquidaciones con expand/colapsar detalle de conceptos
  - Botón recalcular individual por empleado
  - CRUD novedades manuales (modal con campos dinámicos por tipo)
  - Botón Sync Humand, Calcular todo, Cerrar período
- ✅ Sidebar: "Liquidaciones" habilitado → `/periodos`
- ✅ Rutas `/periodos` y `/periodos/:id` en App.tsx

### 2.5 CUIL confirmado ✅ (2026-06-11)
- ✅ `buildCuil()` ya implementado correctamente: `cuilCode[0..1] + dni.padStart(8) + cuilCode[2]`
- ✅ Humand devuelve 3 chars (ej: "272") → "27-36111222-2"

---

## FASE 3 — Recibos y exportación 🔄 EN PROGRESO

### 3.1 Generación de recibos ✅ (2026-06-11)
- ✅ `RecibosService` — genera PDF con formato LCT Art. 140 usando pdfkit
- ✅ `POST /periodos/:id/recibos/generar` — generación masiva del período
- ✅ `POST /periodos/:id/liquidaciones/:empleadoId/recibo` — generar recibo individual
- ✅ `GET /periodos/:id/liquidaciones/:empleadoId/recibo` — descargar PDF
- ✅ Frontend: botón "Descargar recibo" por empleado + botón "Generar recibos" masivo
- ⏳ Publicación en Humand Documents (`folderId` a confirmar con RRHH)

### 3.2 Exportación Bejerman ❌ BLOQUEADO
- ❌ **BLOQUEANTE CRÍTICO:** Necesita ejemplo real de TXT Bejerman (Fernando)
  - Campos exactos, longitudes, códigos de concepto, encoding
- ⏳ Servicio `BejermanExportService`
- ⏳ UI: Descarga/envío del archivo

### 3.3 F.931 — Archivo SiAp/SICOSS ✅ (2026-06-11)
- ✅ `F931Service` — genera TXT semicolon-delimited con registro por empleado:
  - CUIL, apellido/nombre, situación de revista, período, días trabajados
  - Remuneración bruta e imponible (deducida del aporte jubilatorio)
  - Aportes empleado: jubilación 11%, INSSJP 3%, obra social 3%
  - Contribuciones patronales individuales: jubilación, INSSJP, OS, AF, desempleo
  - Totales al pie del archivo
- ✅ `GET /periodos/:id/f931` — descarga el TXT con nombre `F931_AAAAMM_Espert.txt`
- ✅ Frontend: botón "F.931" en header del período (visible cuando hay liquidaciones calculadas)
- ⚠️ RNOS obra social usa código placeholder — confirmar por empleado con RRHH

---

## FASE 4 — Integración ARCA/AFIP 🔄 EN PROGRESO

### 4.1 Libro de Sueldos Digital (LSD) ✅ (2026-06-11)
- ✅ `LsdService.generarArchivo()` — genera TXT semicolon-delimited con todos los conceptos:
  - Haberes: básico, antigüedad, presentismo, HE 50%, HE 100%, vacaciones, otros
  - Deducciones: ausencias, jubilación, INSSJP, OS, sindicato, solidaria, adelantos, embargos
  - Contribuciones patronales desglosadas (jubilación, INSSJP, OS, AF, desempleo)
  - Costo laboral total al pie
- ✅ `GET /periodos/:id/lsd` — descarga `LSD_AAAAMM_Espert.txt`
- ✅ Frontend: botón "LSD" en header del período (junto a F.931)
- ⚠️ Confirmar quién sube el LSD a AFIP (estudio contable o Espert) — el archivo está listo para subida manual

### 4.2 SIRADIG — Ganancias 4ta categoría ❌ BLOQUEADO
- ❌ **BLOQUEANTE:** Confirmar si hay empleados alcanzados por Ganancias en Espert
- ⏳ Consulta de deducciones declaradas por empleado vía web service AFIP
- ⏳ Cálculo mensual de retención acumulada

### 4.3 Retención Ganancias + F.649 ❌ BLOQUEADO
- ❌ Depende de 4.2
- ⏳ Constancia anual de retención (F.649)

### 4.4 Validación CUIL (algoritmo local) ✅ (2026-06-11)
- ✅ `utils/cuil.ts` — `validarCuil()`: verifica dígito verificador + prefijo válido (no requiere ARCA)
- ✅ `LsdService.validarCuilesPeriodo()` — valida todos los empleados del período
- ✅ `GET /periodos/:id/validar-cuiles` — retorna resumen (total/válidos/sin CUIL/inválidos) + detalle
- ✅ Frontend: botón "Validar CUILes" en header del período, modal con tabla de problemas encontrados
- ⏳ Validación online contra padrón ARCA (pendiente hasta tener credenciales)

---

## FASE 5 — Pago bancario ⏳
- ⏳ Generación archivo acreditación haberes (formato por banco a confirmar)
- ⏳ Incluye: CUIL, CBU, importe neto por empleado
- ⚠️ Confirmar banco de Espert (pendiente #4 tabla de pendientes)

---

## FASE 6 — Reportes avanzados ✅ COMPLETA (2026-06-11)

### 6.1 Backend ✅
- ✅ `ReportesService` — 4 métodos:
  - `costoLaboral(periodoId)` — resumen + desglose por categoría y por concepto
  - `comparativo(anio?)` — todos los períodos calculados, con % de variación mes a mes
  - `obraSocial(periodoId)` — aportes agrupados por obra social (empleado 3% + patronal 6%)
  - `generarExcel(periodoId)` — workbook `.xlsx` con 4 hojas: Nómina, Detalle conceptos, Obra social, Info
- ✅ `ReportesController` — 4 endpoints GET bajo `/reportes`
- ✅ `exceljs` instalado en la API
- ✅ `ReportesModule` registrado en `AppModule`

### 6.2 Frontend ✅
- ✅ `ReportesPage` — 3 tabs: Costo laboral / Comparativo / Obra social
  - Selector de período en el header
  - 5 stat cards (empleados, haberes, deducciones, neto, costo total)
  - Tabla por categoría + tabla por concepto
  - Comparativo mes a mes con variación % respecto al mes anterior
  - Resumen obra social con totales
  - Botón "Excel" descarga `.xlsx` directo
- ✅ Ruta `/reportes` en `App.tsx`
- ✅ Nav item "Reportes" habilitado en sidebar

---

## FASE 7 — TADEVA 🔒 FUERA DE MVP

- 🔒 Segunda empresa (régimen día/hora)
- 🔒 Período diferente (16–17)
- 🔒 Escala salarial separada

---

## Pendientes / decisiones abiertas

| # | Pendiente | Responsable | Prioridad |
|---|-----------|-------------|-----------|
| 1 | Ejemplo TXT Bejerman | Fernando | 🔵 POSTERGADO (no bloquea MVP) |
| 2 | ~~Confirmar nombre del campo CUIL en Humand~~ ✅ campo `cuil` devuelve 3 chars | — | ✅ RESUELTO |
| 3 | ~~Token Humand API~~ ✅ (copiar de rrhh-app-gastos) | — | ✅ RESUELTO |
| 4 | Excel escalas salariales CCT | RRHH | 🟡 ALTA |
| 5 | Feriados 2025/2026 | Dario | 🟡 ALTA |
| 6 | folderId Humand para recibos | RRHH / Humand | 🟠 MEDIA |
| 7 | Usuario admin inicial (seed) | Dario | 🟡 ALTA |
| 8 | **SAC — implementar cálculo en `CalculadorService`** (ver `docs/sac-aguinaldo.md`) | Dev | 🟡 ALTA |

---

## Backlog Empleados (ver backlog-empleados-humand.md)

### Fase C — Novedades y asistencia en la ficha del empleado ✅ (2026-06-11)
- ✅ C1 — Tab "Novedades": `GET /empleados/:id/novedades?periodoId=` — listado completo del empleado, filtrable por período; tabla tipo/descripción/cantidad/importe/origen/período
- ✅ C2 — Tab "Asistencia": `GET /empleados/:id/asistencia?periodoId=` — consulta en tiempo real a Humand API (`/time-tracking/entries`), cruce con feriados en DB, filas por día con estado Normal/Sin fichaje/Feriado/Fin de semana, resumen días fichados/hábiles, selector de período

---

## Historial de cambios

| Fecha | Descripción |
|-------|-------------|
| 2026-06-10 | Scaffold inicial: monorepo, API NestJS, schema Prisma, web shell con DaisyUI + Aceternity UI |
| 2026-06-11 | Fase 1.1: CategoriasModule (API) + CategoriasPage (web) — ABM categorías + escalas salariales |
| 2026-06-11 | Fase 1.2: FeriadosModule (API) + FeriadosPage (web) — feriados nacionales 2025/2026 + seed automático |
| 2026-06-11 | Fase 1.3: PATCH /empleados/:id + modal edición empleado (categoría, CUIL, obra social, turno, cargo) |
| 2026-06-11 | Fase 1.4: ConvenioVersion + ParametroPrevisional (schema+migración+API+seed) + ConfiguracionPage con tabs |
| 2026-06-11 | Fase 2: Schema Novedad + TipoPeriodo + snapshots (migración), CalculadorService CCT 410/05 completo, LiquidacionesModule (API REST + Novedades + sync Humand), PeriodosPage + PeriodoDetallePage |
| 2026-06-11 | Fase 3.1: RecibosService (pdfkit, LCT Art.140), endpoints REST (generar individual + masivo + descarga), botones Descargar recibo por empleado + Generar recibos en PeriodoDetallePage |
| 2026-06-11 | Restructura fases: Fase 4 ARCA/AFIP (LSD, SIRADIG, Ganancias, CUIL online), Fase 5 Pago bancario, Fase 6 Reportes, Fase 7 TADEVA — scope y progreso actualizados |
| 2026-06-11 | Fase 3.3: F931Service (SICOSS semicolon-delimited), GET /periodos/:id/f931, botón F.931 en PeriodoDetallePage |
| 2026-06-11 | Fase 4.1: LsdService (RG 3781 semicolon-delimited completo), GET /periodos/:id/lsd, botón LSD en PeriodoDetallePage |
| 2026-06-11 | Fase 4.4: utils/cuil.ts (validarCuil — dígito verificador + prefijo), GET /periodos/:id/validar-cuiles, botón Validar CUILes + modal de resultados en PeriodoDetallePage |
| 2026-06-11 | Fase 6 completa: ReportesModule (costo laboral, comparativo, obra social, Excel .xlsx con exceljs), ReportesPage con 3 tabs + selector período + descarga Excel |
| 2026-06-11 | Fase C (backlog empleados): Tab Novedades + Tab Asistencia en EmpleadoDetallePage — nuevos endpoints GET /empleados/:id/novedades y GET /empleados/:id/asistencia |
| 2026-06-11 | Seguridad: remediación OWASP Top 10 (RolesGuard, ThrottlerGuard, helmet, JWT_SECRET fail-fast, seed password aleatoria, sin logs PII Humand) |
| 2026-06-11 | DELETE /periodos/:id (solo BORRADOR, solo ADMIN) + botón eliminar en PeriodosPage con modal de confirmación |
| 2026-06-11 | Documentación SAC: docs/sac-aguinaldo.md — plan completo de implementación (fórmula, aportes, casos borde, archivos a modificar); PROGRESO actualizado |
