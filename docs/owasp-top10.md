# Análisis OWASP Top 10 (2021) — Liquidador de Sueldos

> Fecha: 2026-06-11
> Alcance: `apps/api` (NestJS + Prisma), `apps/web` (React + Vite), `docker-compose.yml`.

## Resumen ejecutivo

| Categoría | Riesgo | Hallazgo principal |
|---|---|---|
| A01 Broken Access Control | 🔴 Alto | No hay autorización por rol (roles decorativos) |
| A02 Cryptographic Failures | 🔴 Alto | `HUMAND_API_KEY` real en `.env` del repo; fallback de `JWT_SECRET` |
| A03 Injection | 🟢 Bajo | Prisma tipado + `ValidationPipe` global |
| A04 Insecure Design | 🟡 Medio | Sin CSRF explícito; Throttler importado pero inactivo |
| A05 Security Misconfiguration | 🟡 Medio | Credenciales débiles en Docker; Redis sin password; falta `helmet` |
| A06 Vulnerable Components | ⚪ No verificado | Falta auditoría de dependencias periódica |
| A07 Auth Failures | 🟡 Medio | Usuario seed conocido; sin revocación de sesión |
| A08 Data Integrity Failures | 🟢 Bajo | Sin hallazgos |
| A09 Logging & Monitoring | 🟡 Medio | Sin auditoría de acciones sensibles |
| A10 SSRF | 🟢 Bajo | Sin hallazgos |

---

## A01 — Broken Access Control 🔴 Alto

- **No existe autorización por rol.** El schema define roles `ADMIN | RRHH | CONSULTA` y el JWT incluye `rol`, pero ningún endpoint lo verifica: no hay `RolesGuard` ni decorador `@Roles`. Cualquier usuario `CONSULTA` puede crear/cerrar períodos, editar escalas salariales y empleados, o borrar configuración. Solo se chequea autenticación (`apps/api/src/modules/auth/auth.guard.ts`).
- El frontend tampoco restringe rutas por rol (`apps/web/src/components/ProtectedRoute.tsx` solo verifica que haya usuario).

**Fix:** crear un `RolesGuard` global + decorador `@Roles('ADMIN', 'RRHH')` en todos los endpoints de escritura.

## A02 — Cryptographic Failures 🔴 Alto

- **Secretos reales commiteados en `apps/api/.env`:** la `HUMAND_API_KEY` de producción está en texto plano (línea 18). Es una credencial Basic de la API de Humand con datos personales de empleados. **Rotarla** y moverla a un secret manager o al menos fuera del repo.
- `JWT_SECRET` con fallback hardcodeado `'dev-secret-change-in-prod'` en `apps/api/src/modules/auth/auth.module.ts:10`. Si en producción falta la variable de entorno, los tokens son falsificables. **Fix:** fallar al arrancar si `JWT_SECRET` no está definida o es demasiado corta.
- ✅ Bien: bcrypt para passwords, cookie `httpOnly` + `secure` en producción.

## A03 — Injection 🟢 Bajo

- Prisma con queries tipadas en todos los servicios — no hay SQL crudo ni `$queryRawUnsafe`.
- `ValidationPipe` global con `whitelist` + `forbidNonWhitelisted` (`apps/api/src/main.ts:14-20`). ✅
- Detalle menor: el `filename` del Excel se interpola en `Content-Disposition` (`apps/api/src/modules/reportes/reportes.controller.ts:38`); hoy viene del servicio y es seguro, pero sanitizarlo si alguna vez incluye datos de usuario.

## A04 — Insecure Design 🟡 Medio

- **Sin protección CSRF explícita.** La autenticación es 100% por cookie; `sameSite: 'lax'` mitiga POSTs cross-site en navegadores modernos, pero es la única defensa. Considerar `sameSite: 'strict'` o token CSRF.
- **Sin lockout ni rate limit efectivo en login:** `ThrottlerModule` está importado en `apps/api/src/app.module.ts:19` pero el `ThrottlerGuard` nunca se registra (ni global ni por endpoint), así que no tiene efecto. El login es fuerza-brutable.

**Fix:** registrar `{ provide: APP_GUARD, useClass: ThrottlerGuard }` en `AppModule`.

## A05 — Security Misconfiguration 🟡 Medio

- Postgres con credenciales `espert/espert` y puerto 5433 expuesto al host (`docker-compose.yml`); Redis en 6380 expuesto **sin password**. Aceptable para dev local, inaceptable si ese compose llega a un servidor.
- `BULL_BOARD_PASSWORD` vacío en `.env`.
- Falta `helmet` (headers de seguridad) en la API.
- ✅ Bien: Swagger solo fuera de producción, CORS restringido a `WEB_URL`.

## A06 — Vulnerable & Outdated Components ⚪ No verificado

- No se corrió auditoría de dependencias en este análisis. Recomendado: `pnpm audit` periódico o Dependabot/Renovate. Stack moderno (NestJS, Prisma, Vite), riesgo base bajo.

## A07 — Identification & Authentication Failures 🟡 Medio

- **Usuario seed `admin@espert.test / Admin1234!`** en `apps/api/prisma/seed.ts:77` — credencial conocida que quedaría activa si el seed corre en producción. Forzar cambio de password o generar una aleatoria impresa una sola vez.
- Sin revocación de sesión: el logout solo borra la cookie; el JWT sigue siendo válido 8 hs. Para una app de sueldos, considerar sesiones en Redis o TTL más corto con refresh token.
- No hay endpoint de cambio de password ni política de complejidad (solo `MinLength(6)`).

## A08 — Software & Data Integrity Failures 🟢 Bajo

- Sin pipelines CI/CD ni deserialización insegura visibles. `pnpm-lock.yaml` versionado. ✅

## A09 — Security Logging & Monitoring Failures 🟡 Medio

- **No hay auditoría:** quién cerró un período, editó una escala salarial o modificó un empleado no queda registrado. Para datos de nómina es casi obligatorio (tabla `AuditLog` con userId, acción, entidad, timestamp).
- Los intentos de login fallidos no se loguean.
- `apps/api/src/modules/humand/humand.service.ts:33-34` vuelca datos personales de empleados al log en nivel debug.

## A10 — Server-Side Request Forgery 🟢 Bajo

- Las únicas llamadas salientes (axios → Humand) usan URL fija de variable de entorno, sin input del usuario.

---

## Plan de remediación priorizado

1. **Rotar la `HUMAND_API_KEY`** y sacar el `.env` del repo (agregarlo a `.gitignore` cuando se versione con git).
2. **Implementar `RolesGuard`** — hoy los roles son decorativos.
3. **Activar el `ThrottlerGuard`** (especialmente en `/auth/login`) y eliminar el fallback del `JWT_SECRET`.
4. Agregar **auditoría** de acciones sensibles (`AuditLog`) y `helmet`.
5. Endurecer credenciales de Docker/Redis antes de cualquier despliegue fuera de local.
