# Liquidador de Sueldos — Tabacalera Espert SA

Sistema de liquidación de sueldos que reemplaza completamente a Bejerman. Integra Humand para obtener novedades y cubre el ciclo completo: cálculo, recibos, pago bancario y cumplimiento AFIP.

---

## Stack

| Capa | Tecnología |
|---|---|
| Monorepo | pnpm workspaces + Turborepo |
| Backend | NestJS v11 + Prisma v6 + PostgreSQL |
| Frontend | React 19 + Vite + Tailwind v4 + DaisyUI v5 + Aceternity UI |
| Jobs | BullMQ + Redis |
| Auth | JWT en httpOnly cookie |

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
cd liquidador-sueldos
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

> Puertos alternativos para no chocar con FacturacionAutomatica que usa 5432/6379.

### 4. Inicializar base de datos

```powershell
pnpm db:generate   # genera el cliente Prisma
pnpm db:migrate    # crea las tablas
```

### 5. Levantar en desarrollo

```powershell
pnpm dev
```

| App | URL |
|---|---|
| API | http://localhost:3001/api |
| Swagger | http://localhost:3001/api/docs |
| Web | http://localhost:5174 |

---

## Comandos útiles

```powershell
# Desarrollo
pnpm dev                    # levanta API + Web en paralelo
pnpm --filter @espert/sueldos-api start:dev   # solo API
pnpm --filter @espert/sueldos-web dev         # solo Web

# Base de datos
pnpm db:generate            # regenerar cliente Prisma después de cambiar schema
pnpm db:migrate             # aplicar migraciones pendientes
pnpm db:studio              # abrir Prisma Studio (explorador visual de DB)
pnpm db:seed                # cargar datos iniciales

# Build
pnpm build                  # build completo (shared → api → web)

# Tests
pnpm test
```

---

## Estructura del proyecto

```
liquidador-sueldos/
├── apps/
│   ├── api/                    # NestJS — puerto 3001
│   │   ├── prisma/
│   │   │   └── schema.prisma   # schema de la base de datos
│   │   └── src/
│   │       └── modules/
│   │           ├── auth/       # login, logout, JWT cookie
│   │           ├── empleados/  # CRUD + sync desde Humand
│   │           ├── humand/     # cliente Humand API
│   │           ├── usuarios/   # usuarios del sistema
│   │           └── prisma/     # servicio global de DB
│   └── web/                    # React + Vite — puerto 5174
│       └── src/
│           ├── components/
│           │   ├── layouts/    # DashboardLayout, AuthLayout
│           │   └── ui/         # componentes Aceternity UI
│           ├── pages/          # LoginPage, DashboardPage, EmpleadosPage
│           ├── store/          # Zustand (auth)
│           └── lib/            # axios client, utils
├── packages/
│   └── shared/                 # tipos y DTOs compartidos
├── docs/
│   ├── PROGRESO.md             # estado del proyecto, qué falta
│   ├── scope-liquidador-completo.md
│   ├── consulta-stakeholders.html
│   ├── plan-implementacion.md
│   └── humand-solicitud-endpoints.md
└── docker-compose.yml
```

---

## Primer uso

Después de instalar, crear el primer usuario admin desde Prisma Studio o con un seed:

```powershell
pnpm db:studio
# Abrir tabla "usuarios" → agregar registro con passwordHash de bcrypt
```

O crear un seed en `apps/api/prisma/seed.ts`.

---

## Documentación adicional

- [PROGRESO.md](docs/PROGRESO.md) — estado actual del desarrollo, qué está hecho y qué falta
- [Scope completo](docs/scope-liquidador-completo.md) — alcance del sistema (reemplaza Bejerman)
- [Plan de implementación](docs/plan-implementacion.md) — arquitectura y fases detalladas
- [Humand API](docs/humand-solicitud-endpoints.md) — endpoints disponibles y estructura de respuesta
