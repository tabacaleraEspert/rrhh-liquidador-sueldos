# Liquidador de Sueldos — Tabacalera Espert SA

Sistema de liquidación automática de sueldos para ~191 empleados bajo el CCT 410/05 (SUETRA).
Integra Humand (RRHH) para sincronizar empleados y novedades, calcula haberes según convenio,
genera recibos PDF, archivos AFIP (F.931 y LSD) y reportes de costo laboral.

---

## Estado actual

| Fase | Estado |
|------|--------|
| 0 — Infraestructura base | ✅ Completa |
| 1 — Datos maestros (categorías, feriados, config CCT/AFIP) | ✅ Completa |
| 2 — Motor de liquidación CCT 410/05 | ✅ Completa |
| 3 — Recibos PDF + F.931 SICOSS | ✅ Completa |
| 4 — LSD AFIP + Validación CUILes | ✅ Completa |
| 5 — Pago bancario | ⏳ Pendiente |
| 6 — Reportes (costo laboral, comparativo, obra social, Excel) | ✅ Completa |
| Empleados — ficha completa (novedades + asistencia Humand) | ✅ Completa |
| Exportación Bejerman | ❌ Bloqueada (espera ejemplo TXT de Fernando) |

Ver [docs/PROGRESO.md](docs/PROGRESO.md) para el detalle completo.

---

## Stack

| Capa | Tecnología |
|------|-----------|
| Monorepo | pnpm workspaces + Turborepo |
| Backend | NestJS v11 + Prisma v7 + PostgreSQL |
| Frontend | React 19 + Vite + Tailwind v4 + DaisyUI v5 + Aceternity UI |
| Jobs | BullMQ + Redis |
| Auth | JWT en httpOnly cookie (roles: ADMIN \| RRHH \| CONSULTA) |
| PDF | pdfkit |
| Excel | exceljs |

---

## Prerequisitos

- [Node.js](https://nodejs.org) v20+ (recomendado v22 LTS)
- [pnpm](https://pnpm.io) v9+
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

---

## Instalación

### 1. Clonar e instalar dependencias

```powershell
git clone <repo-url>
cd rrhh-liquidador-sueldos
pnpm install
```

### 2. Variables de entorno

```powershell
copy apps\api\.env.example apps\api\.env
```

Completar en `apps/api/.env`:

```env
DATABASE_URL=postgresql://espert:espert@localhost:5433/espert_sueldos
REDIS_URL=redis://localhost:6380
JWT_SECRET=<string-largo-aleatorio-minimo-32-chars>
HUMAND_API_URL=https://api-prod.humand.co/public/api/v1
HUMAND_API_KEY=<copiar-de-rrhh-app-gastos/.env>
```

### 3. Levantar infraestructura

```powershell
docker compose up -d
```

Levanta PostgreSQL (puerto **5433**) y Redis (puerto **6380**).

> Puertos alternativos para no pisar a FacturacionAutomatica que usa 5432/6379.

### 4. Inicializar base de datos

```powershell
pnpm db:generate   # genera el cliente Prisma
pnpm db:migrate    # crea todas las tablas
pnpm db:seed       # carga datos iniciales (categorías CCT, feriados 2025/2026, config convenio/AFIP)
```

### 5. Levantar en desarrollo

```powershell
pnpm dev
```

| App | URL |
|-----|-----|
| API | http://localhost:3001/api |
| Swagger | http://localhost:3001/api/docs |
| Web | http://localhost:5174 |

---

## Comandos útiles

```powershell
# Desarrollo
pnpm dev                                        # levanta API + Web en paralelo
pnpm --filter @espert/sueldos-api start:dev     # solo API
pnpm --filter @espert/sueldos-web dev           # solo Web

# Base de datos
pnpm db:generate   # regenerar cliente Prisma después de cambiar schema
pnpm db:migrate    # aplicar migraciones pendientes
pnpm db:studio     # abrir Prisma Studio (explorador visual de DB)
pnpm db:seed       # cargar datos iniciales

# Build
pnpm build         # build completo (shared → api → web)
```

---

## Módulos implementados

### API (NestJS — puerto 3001)

| Módulo | Endpoints principales |
|--------|----------------------|
| `auth` | `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| `empleados` | `GET/PATCH /empleados/:id`, `GET /empleados/:id/novedades`, `GET /empleados/:id/asistencia`, `POST /empleados/sync` |
| `categorias` | CRUD categorías CCT + escalas salariales versionadas |
| `feriados` | CRUD feriados + seed nacionales 2025/2026 |
| `configuracion` | `ConvenioVersion` (parámetros CCT) + `ParametroPrevisional` (alícuotas AFIP) versionados |
| `liquidaciones` | Períodos, cálculo masivo/individual CCT 410/05, novedades, sync Humand time-off |
| `recibos` | Generación PDF LCT Art. 140 individual y masiva |
| `f931` | Archivo SICOSS semicolon-delimited (`GET /periodos/:id/f931`) |
| `lsd` | Libro Sueldos Digital RG 3781 (`GET /periodos/:id/lsd`) |
| `reportes` | Costo laboral, comparativo mes a mes, obra social, descarga Excel |
| `humand` | Cliente Humand API (users, time-off, time-tracking) |

### Web (React — puerto 5174)

| Ruta | Página |
|------|--------|
| `/` | Dashboard con stats |
| `/empleados` | Tabla con filtros + sync Humand |
| `/empleados/:id` | Ficha completa: datos, novedades, asistencia real Humand, raw Humand |
| `/categorias` | ABM categorías CCT + escalas salariales |
| `/feriados` | Grilla anual de feriados |
| `/configuracion` | Parámetros CCT + parámetros previsionales AFIP |
| `/periodos` | Lista de períodos de liquidación |
| `/periodos/:id` | Detalle: liquidaciones, novedades, botones F.931 / LSD / Validar CUILes / Recibos |
| `/reportes` | Costo laboral, comparativo, obra social + descarga Excel |

---

## Estructura del proyecto

```
rrhh-liquidador-sueldos/
├── apps/
│   ├── api/                        # NestJS — puerto 3001
│   │   ├── prisma/
│   │   │   ├── schema.prisma       # schema completo de la DB
│   │   │   ├── seed.ts             # datos iniciales (categorías, feriados, config)
│   │   │   └── migrations/         # migraciones Prisma
│   │   └── src/
│   │       ├── app.module.ts
│   │       └── modules/
│   │           ├── auth/           # JWT httpOnly cookie
│   │           ├── empleados/      # CRUD + sync Humand + novedades + asistencia
│   │           ├── categorias/     # ABM categorías CCT + escalas salariales
│   │           ├── configuracion/  # ConvenioVersion + ParametroPrevisional
│   │           ├── feriados/       # CRUD + seed nacionales
│   │           ├── liquidaciones/  # motor CCT 410/05, períodos, novedades, recibos, F931, LSD
│   │           ├── reportes/       # costo laboral, comparativo, Excel
│   │           ├── humand/         # cliente Humand API
│   │           ├── usuarios/       # usuarios del sistema
│   │           └── prisma/         # PrismaService global
│   └── web/                        # React + Vite — puerto 5174
│       └── src/
│           ├── components/
│           │   ├── layouts/        # DashboardLayout, AuthLayout
│           │   └── ui/             # BackgroundBeams, CardSpotlight (Aceternity)
│           ├── pages/
│           │   ├── empleados/      # EmpleadosPage, EmpleadoDetallePage
│           │   ├── categorias/     # CategoriasPage
│           │   ├── feriados/       # FeriadosPage
│           │   ├── configuracion/  # ConfiguracionPage
│           │   ├── periodos/       # PeriodosPage, PeriodoDetallePage
│           │   └── reportes/       # ReportesPage
│           ├── store/              # Zustand (auth)
│           └── lib/                # axios client, utils
├── packages/
│   └── shared/                     # tipos y DTOs compartidos
├── docs/
│   ├── PROGRESO.md                 # estado detallado del proyecto
│   ├── plan-implementacion.md      # plan completo de implementación
│   ├── humand-solicitud-endpoints.md # endpoints Humand verificados en producción
│   └── backlog-empleados-humand.md # backlog fases A/B/C empleados
└── docker-compose.yml
```

---

## Integración Humand

Todos los endpoints de lectura verificados en producción (junio 2026):

| Endpoint | Uso |
|----------|-----|
| `GET /users` | Sync de empleados (191 activos) |
| `GET /time-off/requests` | Novedades del período (vacaciones, licencias) |
| `GET /time-tracking/entries` | Asistencia en tiempo real por empleado y período |
| `POST /users/:id/documents/files` | Publicación de recibos _(pendiente folderId)_ |

> Ver [docs/humand-solicitud-endpoints.md](docs/humand-solicitud-endpoints.md) para la estructura completa de respuestas y parámetros.

---

## Reglas de negocio clave

- **Período:** 26 del mes anterior → 25 del mes actual (30 días)
- **CCT:** 410/05 SUETRA con modificaciones internas de Espert
- **Divisor:** 200 hs (para valor día/hora)
- **Presentismo:** se pierde con ausencias injustificadas; base configurable por convenio
- **CUIL:** Humand entrega 3 chars (prefijo + dígito verificador); el DNI completa los 8 dígitos centrales

---

## Pendientes críticos

| # | Pendiente | Responsable |
|---|-----------|-------------|
| 1 | Ejemplo TXT Bejerman (campos, longitudes, códigos de concepto) | Fernando |
| 2 | Excel escalas salariales CCT reales | RRHH |
| 3 | `folderId` Humand para publicar recibos | RRHH / Humand |
| 4 | Usuario admin inicial (seed o Prisma Studio) | Dario |

---

## Documentación adicional

- [PROGRESO.md](docs/PROGRESO.md) — estado actual del desarrollo
- [plan-implementacion.md](docs/plan-implementacion.md) — arquitectura y fases
- [humand-solicitud-endpoints.md](docs/humand-solicitud-endpoints.md) — API Humand verificada
- [backlog-empleados-humand.md](docs/backlog-empleados-humand.md) — ficha del empleado (novedades + asistencia)
