# Liquidador de Sueldos — Tabacalera Espert SA

## Qué es este proyecto

Sistema de liquidación automática de sueldos para Espert SA (~191 empleados, CCT 410/05 SUETRA).
Integra Humand (RRHH) para obtener novedades y genera exportación al ERP Bejerman.

## Documentación obligatoria

Antes de trabajar, leer en orden:

1. **`docs/PROGRESO.md`** — Estado actual, qué está hecho, qué falta, pendientes.
2. **`docs/plan-implementacion.md`** — Plan completo de implementación (1200 líneas).
3. **`docs/humand-solicitud-endpoints.md`** — Endpoints Humand verificados en producción.

## Stack técnico

- **Monorepo:** pnpm workspaces + Turborepo
- **Backend:** NestJS v11 + Prisma v7 + PostgreSQL (puerto 5433 en dev)
- **Frontend:** Vite + React 19 + Tailwind v4 + **DaisyUI v5** + **Aceternity UI** (framer-motion)
- **Cache/Jobs:** Redis (puerto 6380 en dev) + BullMQ
- **Auth:** JWT en httpOnly cookie, roles: ADMIN | RRHH | CONSULTA
- **Shared:** `packages/shared` — tipos y DTOs compartidos

## Comandos principales

```bash
# Levantar infra (postgres + redis)
docker compose up -d

# Instalar dependencias (desde raíz)
pnpm install

# Generar cliente Prisma
pnpm db:generate

# Migrar DB
pnpm db:migrate

# Dev (ambas apps)
pnpm dev

# Solo API (puerto 3001)
pnpm --filter @espert/sueldos-api start:dev

# Solo Web (puerto 5174)
pnpm --filter @espert/sueldos-web dev
```

## Variables de entorno

Copiar `apps/api/.env.example` a `apps/api/.env` y completar:
- `HUMAND_API_TOKEN` — token de la API de Humand
- `JWT_SECRET` — mínimo 32 chars en producción

## Reglas de negocio clave

- **Período:** 26 del mes anterior → 25 del mes actual (exactamente 30 días)
- **CCT:** 410/05 (SUETRA) con modificaciones internas de Espert
- **Divisor:** 200 días (para calcular valor día/hora)
- **Presentismo:** reglas propias (ver plan-implementacion.md)
- **Empresa principal:** Espert SA — TADEVA es Phase 4 (fuera del MVP)

## Integración Humand

Endpoints verificados en producción:
- `GET /users` — 191 empleados, 4 páginas
- `GET /time-off/requests` — 97 solicitudes activas
- `GET /time-tracking/entries` — 82 con fichada real (kiosk)
- `GET /documents` — para publicación de recibos

## Pendientes críticos (bloqueantes para MVP)

1. Formato TXT Bejerman — necesita ejemplo real de Fernando
2. CUILes completos — Humand solo da prefijo (20/27)
3. Datos maestros — categorías, escalas salariales, CCT, feriados

## Convenciones

- Sin comentarios que expliquen el "qué" (los nombres ya lo dicen)
- Credenciales siempre en variables de entorno
- Errores de Humand API: loguear y no romper el proceso
- Módulos NestJS: un módulo por dominio (empleados, liquidaciones, recibos, etc.)
