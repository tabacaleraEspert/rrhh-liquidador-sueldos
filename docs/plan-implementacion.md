# Liquidador de Sueldos — Plan de Implementación

> **Empresas:** Tabacalera Espert S.A. y TADEVA — Provincia de Buenos Aires  
> **Alcance inicial:** Tabacalera Espert S.A.  
> **Convenio:** CCT 410/05 (SUETRA) y acuerdos homologados  
> **Versión:** 1.1 · Junio 2026  
> **Stack de referencia:** `L:\Proyectos_IT4W\Espert\FacturacionAutomatica`

---

## Índice

1. [Resumen ejecutivo](#1-resumen-ejecutivo)
2. [Stack técnico](#2-stack-técnico)
3. [Estructura del monorepo](#3-estructura-del-monorepo)
4. [Reglas de negocio clave](#4-reglas-de-negocio-clave)
5. [Modelo de datos](#5-modelo-de-datos)
6. [Motor de cálculo](#6-motor-de-cálculo)
7. [Integración Humand](#7-integración-humand)
8. [Integración Bejerman](#8-integración-bejerman)
9. [Frontend — pantallas](#9-frontend--pantallas)
10. [API — módulos NestJS](#10-api--módulos-nestjs)
11. [Fases de implementación](#11-fases-de-implementación)
12. [Riesgos y decisiones pendientes](#12-riesgos-y-decisiones-pendientes)
13. [Roadmap futuro (post-MVP)](#13-roadmap-futuro-post-mvp)

---

## 1. Resumen ejecutivo

Sistema web para liquidar sueldos mensuales, calcular aportes/contribuciones, administrar el convenio colectivo y emitir recibos PDF conformes al art. 140 LCT y Ley 27.802 (vigente desde marzo 2026).

**Principio central:** todo lo que cambia por paritarias, convenios o normativa (escalas de básicos, porcentajes de antigüedad y presentismo, alícuotas de aportes, bases imponibles) se administra como **dato versionado con fecha de vigencia**, no como código hardcodeado.

**Empresas involucradas:**
- **Tabacalera Espert S.A.** — alcance del MVP. Mensualizados, período del 26 al 25, integración Humand activa.
- **TADEVA** — segunda empresa con el mismo ERP (Bejerman), liquidación por día y por hora, período del 16 al 17 del mes siguiente. Se incorpora en una fase posterior.

**ERP de liquidación:** ambas empresas usan **Bejerman**. El objetivo estratégico es automatizar el circuito `Humand → Liquidador → Bejerman` para eliminar el proceso manual actual (Excel → Fernando → TXT → Bejerman).

**Diferenciadores propios de Espert:**
- Categorías de convenio son **internas** (tabla propia de la empresa)
- Presentismo aplica o no **según el puesto** — los administrativos no cobran presentismo
- Novedades de Humand (faltas, ausencias) cruzan con el cálculo del presentismo
- Período de liquidación: **del 26 al 25** del mes siguiente; pago al día 25 o hábil siguiente
- Vacaciones y feriados se pagan conforme a LCT; las horas extras tienen recargo diferenciado según tipo y día

---

## 2. Stack técnico

Stack idéntico al proyecto `FacturacionAutomatica`:

| Capa | Tecnología | Versión |
|------|-----------|---------|
| Frontend | Vite + React + TypeScript | React 19 / Vite 8 |
| UI | Tailwind CSS v4 + shadcn/ui + Base UI | — |
| Server state | TanStack React Query | v5 |
| HTTP client | Axios (transport layer de React Query) | — |
| UI state | Zustand | v5 |
| Formularios | React Hook Form + Zod | — |
| Enrutamiento | React Router DOM | v7 |
| Backend | NestJS | v11 |
| ORM | Prisma | v7 |
| Base de datos | PostgreSQL | 16+ |
| Cola de trabajos | BullMQ + Redis | — |
| Scheduler | @nestjs/schedule | — |
| Validación | class-validator + class-transformer | — |
| Docs API | @nestjs/swagger (OpenAPI) | — |
| Monorepo | pnpm workspaces + Turborepo | — |
| Testing API | Jest + Supertest | — |
| Testing Web | Vitest + Testing Library | — |

**Librería para PDF:** `@react-pdf/renderer` o `pdfmake` (a definir en Fase 1).  
**Aritmética de dinero:** todos los cálculos usan `Decimal.js` — nunca `number` nativo para importes.

---

## 3. Estructura del monorepo

```
liquidador-sueldos/
├── apps/
│   ├── api/                        # NestJS — lógica de negocio y motor de cálculo
│   │   ├── src/
│   │   │   ├── auth/               # JWT, roles, guards
│   │   │   ├── empleados/          # Legajos
│   │   │   ├── puestos/            # Catálogo de puestos (flag presentismo)
│   │   │   ├── categorias/         # Categorías y escalas salariales
│   │   │   ├── convenios/          # ConvenioColectivo + versiones
│   │   │   ├── parametros/         # ParámetroPrevisional por período
│   │   │   ├── novedades/          # Novedades manuales y desde Humand
│   │   │   ├── humand/             # Conector API Humand
│   │   │   ├── bejerman/           # Generador de TXT para Bejerman
│   │   │   ├── liquidacion/        # Motor de cálculo, período, cierre
│   │   │   ├── recibos/            # Generación y almacenamiento de PDF
│   │   │   ├── feriados/           # Calendario de feriados
│   │   │   ├── reportes/           # Reportes por período y empleado
│   │   │   └── auditoria/          # Log de cambios y corridas
│   │   └── prisma/
│   │       ├── schema.prisma
│   │       └── migrations/
│   └── web/                        # Vite + React
│       └── src/
│           ├── features/
│           │   ├── dashboard/
│           │   ├── empleados/
│           │   ├── puestos/
│           │   ├── categorias/
│           │   ├── convenios/
│           │   ├── parametros/
│           │   ├── novedades/
│           │   ├── liquidacion/
│           │   ├── recibos/
│           │   ├── bejerman/       # Pantalla de exportación a Bejerman
│           │   └── reportes/
│           ├── components/ui/      # shadcn/ui components
│           ├── lib/
│           └── store/              # Zustand
├── packages/
│   └── shared/                     # DTOs, tipos, constantes compartidos
├── docs/                           # Este archivo y documentación técnica
├── docker/
├── docker-compose.yml
├── pnpm-workspace.yaml
└── turbo.json
```

---

## 4. Reglas de negocio clave

### 4.1 Período de liquidación

- **Corte:** del **día 26** del mes anterior al **día 25** del mes en curso
- **Fecha de pago:** día 25 del mes, o el día hábil siguiente si cae en feriado/fin de semana
- Vacaciones, feriados nacionales y días no laborables **se pagan** (LCT)
- El período queda **inmutable** una vez cerrado (snapshot de todos los parámetros usados)

### 4.2 Convenio colectivo

- El convenio se verifica en **cada liquidación** usando la versión vigente a la fecha del período
- Las categorías son **internas de Espert** (no necesariamente las del CCT publicado)
- Cada versión del convenio almacena: `% antigüedad/año`, `% presentismo`, `base del presentismo`, `adicionales`, `cuota sindical`, `vigenciaDesde`
- Cuando hay paritaria o actualización: se carga **nueva versión** con `vigenciaDesde`, el histórico nunca se toca

### 4.3 Presentismo

| Puesto | Cobra presentismo |
|--------|-----------------|
| Producción, logística, operarios | Sí |
| Administrativos | **No** |
| Otros puestos | Configurable por el Admin |

- El flag `aplicaPresentismo` vive en la entidad `Puesto`, no en el empleado
- El presentismo **se pierde** si hay faltas injustificadas en el período (según regla del convenio)
- Una falta **justificada con goce** no hace perder el presentismo
- Una falta **justificada sin goce** tampoco lo hace perder (pero descuenta el día)
- La base de cálculo del presentismo es configurable: `básico` | `básico + antigüedad`

### 4.4 Horas extras

| Tipo | Recargo |
|------|--------|
| Hora extra común (día hábil, hasta 3 primeras) | 50% sobre valor hora |
| Hora extra especial (más de 3 en día hábil) | 100% sobre valor hora |
| Hora extra en día feriado o no laborable | 100% sobre valor hora |
| Hora extra nocturna | Según convenio (configurable) |

- **Valor hora** = remunerativo mensual ÷ 200 (divisor configurable por convenio)
- Las horas extras se cargan como **novedades** del período (origen: Humand o manual)

### 4.5 Vacaciones (LCT art. 150–157)

| Antigüedad | Días hábiles |
|-----------|-------------|
| Hasta 5 años | 14 |
| 5 a 10 años | 21 |
| 10 a 20 años | 28 |
| Más de 20 años | 35 |

- Se pagan **antes** de iniciar la licencia
- Valor día vacaciones = remunerativo mensual ÷ 25
- El período de vacaciones va como novedad; el motor genera la línea correspondiente en el recibo

### 4.6 Aportes y contribuciones

| Concepto | Cargo | Alícuota ref. |
|---------|-------|--------------|
| Jubilación SIPA | Trabajador | 11% |
| INSSJP / PAMI | Trabajador | 3% |
| Obra social | Trabajador | 3% |
| Cuota sindical | Trabajador | Según CCT (≈2–3%) |
| Contribuciones patronales | Empleador | ≈24–27% (parámetro) |

- Todos son **parámetros editables** por período
- Los aportes se calculan sobre la base imponible acotada por topes mínimo/máximo de ANSES (actualización mensual)
- Desde 2026 (Ley 27.802) las contribuciones patronales **deben figurar en el recibo** (informativo)

### 4.7 SAC (aguinaldo)

- 50% de la **mayor remuneración mensual** devengada en el semestre (ene–jun / jul–dic)
- Períodos incompletos: proporcional a días efectivamente trabajados
- Se abona: junio y diciembre (o al egreso)

---

## 5. Modelo de datos

### 5.1 Entidades principales (Prisma schema)

```prisma
// --- ESTRUCTURA ORGANIZACIONAL ---

model Puesto {
  id                String      @id @default(uuid())
  nombre            String      @unique
  aplicaPresentismo Boolean     @default(false)
  descripcion       String?
  empleados         Empleado[]
  createdAt         DateTime    @default(now())
  updatedAt         DateTime    @updatedAt
}

model Categoria {
  id          String          @id @default(uuid())
  codigo      String          @unique
  nombre      String
  descripcion String?
  empleados   Empleado[]
  escalas     EscalaSalarial[]
  createdAt   DateTime        @default(now())
  updatedAt   DateTime        @updatedAt
}

model EscalaSalarial {
  id            String    @id @default(uuid())
  categoriaId   String
  categoria     Categoria @relation(fields: [categoriaId], references: [id])
  basicoMensual Decimal   @db.Decimal(14, 2)
  vigenciaDesde DateTime
  createdAt     DateTime  @default(now())

  @@unique([categoriaId, vigenciaDesde])
}

// --- CONVENIO COLECTIVO ---

model ConvenioColectivo {
  id          String             @id @default(uuid())
  nombre      String             // ej: "CCT 410/05 - SUETRA"
  descripcion String?
  versiones   ConvenioVersion[]
  createdAt   DateTime           @default(now())
}

model ConvenioVersion {
  id                      String            @id @default(uuid())
  convenioId              String
  convenio                ConvenioColectivo @relation(fields: [convenioId], references: [id])
  vigenciaDesde           DateTime
  // Antigüedad
  pctAntiguedadPorAnio    Decimal           @db.Decimal(5, 4)  // ej: 0.01 = 1%/año
  // Presentismo
  pctPresentismo          Decimal           @db.Decimal(5, 4)
  basePresentismo         BasePresentismo   // BASICO | BASICO_MAS_ANTIGUEDAD
  // Horas extras
  divisorHorasMes         Int               @default(200)
  recargoHeComun          Decimal           @db.Decimal(5, 4)  // 0.50
  recargoHeEspecial       Decimal           @db.Decimal(5, 4)  // 1.00
  recargoHeFeriado        Decimal           @db.Decimal(5, 4)  // 1.00
  // Faltas
  divisorDiasMes          Int               @default(30)
  // Cuota sindical
  pctCuotaSindical        Decimal           @db.Decimal(5, 4)
  notas                   String?
  createdAt               DateTime          @default(now())

  @@unique([convenioId, vigenciaDesde])
}

enum BasePresentismo {
  BASICO
  BASICO_MAS_ANTIGUEDAD
}

// --- PARÁMETROS PREVISIONALES ---

model ParametroPrevisional {
  id                      String   @id @default(uuid())
  periodoAnio             Int
  periodoMes              Int      // 1-12
  // Aportes trabajador
  pctJubilacion           Decimal  @db.Decimal(5, 4)  // 0.11
  pctPami                 Decimal  @db.Decimal(5, 4)  // 0.03
  pctObraSocial           Decimal  @db.Decimal(5, 4)  // 0.03
  // Contribuciones patronales
  pctContribucionPatronal Decimal  @db.Decimal(5, 4)
  // Bases imponibles ANSES
  baseImponibleMinima     Decimal  @db.Decimal(14, 2)
  baseImponibleMaxima     Decimal  @db.Decimal(14, 2)
  fuente                  String?  // ej: "Res. ANSES Mayo 2026"
  createdAt               DateTime @default(now())

  @@unique([periodoAnio, periodoMes])
}

// --- FERIADOS ---

model Feriado {
  id          String   @id @default(uuid())
  fecha       DateTime
  nombre      String
  tipo        TipoFeriado
  createdAt   DateTime @default(now())

  @@unique([fecha])
}

enum TipoFeriado {
  NACIONAL
  NO_LABORABLE
  PUENTE
}

// --- EMPLEADOS / LEGAJOS ---

model Empleado {
  id               String     @id @default(uuid())
  legajoInterno    String     @unique
  humandId         String?    @unique
  cuil             String     @unique
  dni              String     @unique
  apellido         String
  nombre           String
  email            String?    @unique
  fechaIngreso     DateTime
  fechaNacimiento  DateTime?
  categoriaId      String
  categoria        Categoria  @relation(fields: [categoriaId], references: [id])
  puestoId         String
  puesto           Puesto     @relation(fields: [puestoId], references: [id])
  obraSocial       String?
  cbu              String?    // para acreditación bancaria
  situacionRevista SituacionRevista @default(MENSUALIZADO)
  activo           Boolean    @default(true)
  novedades        Novedad[]
  liquidaciones    Liquidacion[]
  createdAt        DateTime   @default(now())
  updatedAt        DateTime   @updatedAt
}

enum SituacionRevista {
  MENSUALIZADO
  JORNALIZADO
}

// --- NOVEDADES ---

model Novedad {
  id              String        @id @default(uuid())
  empleadoId      String
  empleado        Empleado      @relation(fields: [empleadoId], references: [id])
  periodoAnio     Int
  periodoMes      Int
  tipo            TipoNovedad
  fecha           DateTime?     // día específico si aplica
  cantidad        Decimal       @db.Decimal(8, 2)  // días o horas
  descripcion     String?
  origenHumand    Boolean       @default(false)
  humandReferencia String?      // ID del evento en Humand
  aprobada        Boolean       @default(false)
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt
}

enum TipoNovedad {
  FALTA_INJUSTIFICADA
  FALTA_JUSTIFICADA_CON_GOCE
  FALTA_JUSTIFICADA_SIN_GOCE
  LICENCIA_ENFERMEDAD
  LICENCIA_MATERNIDAD_PATERNIDAD
  LICENCIA_VACACIONES
  HORA_EXTRA_COMUN
  HORA_EXTRA_ESPECIAL
  HORA_EXTRA_FERIADO
  SUSPENSION
  ANTICIPO
  EMBARGO
  INGRESO_EN_MES
  EGRESO_EN_MES
}

// --- PERÍODO Y LIQUIDACIÓN ---

model PeriodoLiquidacion {
  id            String              @id @default(uuid())
  anio          Int
  mes           Int                 // 1-12
  tipo          TipoPeriodo
  // Fecha de corte: del 26 del mes anterior al 25 del mes actual
  fechaCorteDesde DateTime          // día 26 mes anterior
  fechaCortHasta  DateTime          // día 25 mes actual
  fechaPago       DateTime          // día 25 o hábil siguiente
  estado          EstadoPeriodo     @default(ABIERTO)
  liquidaciones   Liquidacion[]
  createdAt       DateTime          @default(now())
  updatedAt       DateTime          @updatedAt

  @@unique([anio, mes, tipo])
}

enum TipoPeriodo {
  MENSUAL
  SAC_JUNIO
  SAC_DICIEMBRE
}

enum EstadoPeriodo {
  ABIERTO
  CALCULADO
  APROBADO
  CERRADO
}

model Liquidacion {
  id                     String             @id @default(uuid())
  periodoId              String
  periodo                PeriodoLiquidacion @relation(fields: [periodoId], references: [id])
  empleadoId             String
  empleado               Empleado           @relation(fields: [empleadoId], references: [id])
  // Totales
  totalBrutoRemunerativo Decimal            @db.Decimal(14, 2)
  totalNoRemunerativo    Decimal            @db.Decimal(14, 2)
  totalDescuentos        Decimal            @db.Decimal(14, 2)
  totalNeto              Decimal            @db.Decimal(14, 2)
  totalContribPatronal   Decimal            @db.Decimal(14, 2)
  // Snapshot de parámetros usados (inmutable)
  snapshotParametros     Json
  snapshotConvenio       Json
  snapshotEscala         Json
  detalles               LiquidacionDetalle[]
  recibo                 Recibo?
  createdAt              DateTime           @default(now())

  @@unique([periodoId, empleadoId])
}

model LiquidacionDetalle {
  id              String      @id @default(uuid())
  liquidacionId   String
  liquidacion     Liquidacion @relation(fields: [liquidacionId], references: [id])
  conceptoCodigo  String
  conceptoNombre  String
  tipo            TipoConcepto
  cantidad        Decimal?    @db.Decimal(10, 4)
  base            Decimal?    @db.Decimal(14, 2)
  importe         Decimal     @db.Decimal(14, 2)
  orden           Int
}

enum TipoConcepto {
  REMUNERATIVO
  NO_REMUNERATIVO
  DESCUENTO
  CONTRIBUCION_PATRONAL
}

model Recibo {
  id              String      @id @default(uuid())
  liquidacionId   String      @unique
  liquidacion     Liquidacion @relation(fields: [liquidacionId], references: [id])
  numero          String      @unique
  urlPdf          String?
  publicadoHumand Boolean     @default(false)
  fechaPublicacion DateTime?
  createdAt       DateTime    @default(now())
}

// --- AUDITORÍA Y USUARIOS ---

model Usuario {
  id        String   @id @default(uuid())
  email     String   @unique
  nombre    String
  rol       RolUsuario
  activo    Boolean  @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

enum RolUsuario {
  ADMIN
  LIQUIDADOR
  APROBADOR
  AUDITOR
  CONSULTA
}

model Auditoria {
  id          String   @id @default(uuid())
  entidad     String
  entidadId   String
  accion      String
  usuarioId   String?
  datosAntes  Json?
  datosDespues Json?
  createdAt   DateTime @default(now())
}
```

---

## 6. Motor de cálculo

### 6.1 Secuencia de cálculo (pipeline)

```
1. Resolver contexto del empleado en el período:
   - categoría activa → básico de EscalaSalarial vigente
   - puesto → flag aplicaPresentismo
   - antigüedad = años completos entre fechaIngreso y fecha de corte del período
   - versión de convenio vigente al período
   - parámetros previsionales del período (bases ANSES, alícuotas)

2. Calcular sueldo básico
   básico = EscalaSalarial.basicoMensual vigente

3. Calcular antigüedad
   antigüedad = básico × (pctAntiguedadPorAnio × años)

4. Calcular presentismo (solo si puesto.aplicaPresentismo = true)
   base = básico (o básico + antigüedad según convenio)
   presentismo = base × pctPresentismo
   → se anula si hay faltas injustificadas en el período
   → no se anula por faltas justificadas

5. Calcular adicionales del convenio (título, función, zona — configurables)

6. Calcular horas extras (por cada novedad tipo HE)
   valorHora = remunerativoTotal ÷ divisorHorasMes
   importe = valorHora × cantidad × (1 + recargo según tipo)

7. Aplicar descuentos por novedades
   falta injustificada: -(remunerativoMensual ÷ divisorDiasMes × días)
   falta justificada sin goce: -(idem)
   falta justificada con goce: $0 de descuento, NO pierde presentismo

8. Calcular SAC (si el período es SAC_JUNIO o SAC_DICIEMBRE)
   mejorRemuneracion = MAX de los remunerativos mensuales del semestre
   mesesTrabajados = proporción efectiva del semestre
   SAC = mejorRemuneracion × 0.50 × (mesesTrabajados ÷ 6)

9. Calcular base imponible
   baseImponible = CLAMP(totalRemunerativo, baseMinima, baseMaxima)

10. Calcular aportes del trabajador
    jubilacion   = baseImponible × pctJubilacion
    pami         = baseImponible × pctPami
    obraSocial   = baseImponible × pctObraSocial
    cuotaSindical = totalRemunerativo × pctCuotaSindical

11. Calcular contribuciones patronales (informativo en recibo)
    contribPatronal = baseImponible × pctContribucionPatronal

12. Aplicar otros descuentos (anticipos, embargos, etc.)

13. Totalizar
    brutoRemunerativo = suma de conceptos remunerativos
    noRemunerativo    = suma de conceptos no remunerativos
    descuentos        = aportes + cuotaSindical + otros descuentos
    neto              = brutoRemunerativo + noRemunerativo - descuentos
```

### 6.2 Fórmulas principales

```typescript
// Antigüedad
antiguedad = basico * (pctAntiguedadPorAnio * aniosDeServicio)

// Presentismo
presentismo = puesto.aplicaPresentismo && !tieneFaltasInjustificadas
  ? basePresentismo * pctPresentismo
  : Decimal(0)

// Descuento por falta
descuentoFalta = (remunerativoMensual / divisorDiasMes) * diasFalta

// Hora extra
valorHora = remunerativoMensual / divisorHorasMes
heImporte = valorHora * cantidadHoras * (1 + recargo)

// SAC
sac = mejorRemuneracionSemestre * 0.5 * (mesesTrabajados / 6)

// Base imponible con tope ANSES
baseImponible = Decimal.max(baseMinima, Decimal.min(totalRemunerativo, baseMaxima))

// Aporte genérico
aporte = baseImponible * alicuota
```

### 6.3 Reglas de presentismo por convenio

El motor consulta **en cada liquidación** la `ConvenioVersion` vigente al período. No hay lógica hardcodeada.

| Evento | ¿Pierde presentismo? |
|--------|---------------------|
| Falta injustificada (1 o más días) | **Sí** |
| Falta justificada con goce | No |
| Falta justificada sin goce | No |
| Licencia médica | No |
| Licencia maternidad/paternidad | No |
| Puesto administrativo | Nunca aplica (flag = false) |

---

## 7. Integración Humand

> Documentación interna: `L:\Proyectos_IT4W\Espert\rrhh-app-gastos\docs\humand-api-posibilidades.md`  
> **Prueba real realizada:** junio 2026 — API Key verificada y funcionando, 191 empleados disponibles.

### 7.1 Endpoints disponibles (verificados y documentados)

La API pública de Humand (v1) con API Key expone los siguientes recursos:

**Empleados y organización:**

| Endpoint | Método | Estado | Descripción |
|----------|--------|--------|-------------|
| `/users` | GET | ✅ Funciona | Lista todos los empleados (paginado, 191 registros) |
| `/users/{employeeInternalId}` | GET | ✅ Funciona | Detalle de un empleado por DNI |
| `/users` | POST | ✅ Documentado | Crear nuevo usuario |
| `/users/{employeeInternalId}` | PUT | ✅ Documentado | Upsert usuario completo |
| `/users/{employeeInternalId}` | PATCH | ✅ Documentado | Actualización parcial (sin campos dinámicos) |
| `/users/{employeeInternalId}` | DELETE | ✅ Documentado | Eliminar usuario |
| `/users/{employeeInternalId}/segmentations` | POST | ✅ Documentado | Agregar segmentaciones sin reemplazar las existentes |
| `/users/{employeeInternalId}/segmentations` | PATCH | ✅ Documentado | Reemplazar ítems de una segmentación |
| `/segmentations` | GET | ✅ Funciona | Catálogo de sectores, jerarquías, turnos, etc. |
| `/segmentations` | POST/PUT | ✅ Documentado | Crear o modificar grupos de segmentación |
| `/segmentations/groups/{groupName}/items` | POST | ✅ Documentado | Agregar ítems a una segmentación existente |

**Documentos personales (recibos):**

| Endpoint | Método | Estado | Descripción |
|----------|--------|--------|-------------|
| `/users/{employeeInternalId}/documents/files` | POST | ✅ Documentado | Subir recibo de nómina u otro documento; soporta firma digital |

**Vacaciones y permisos:**

| Endpoint | Método | Estado | Descripción |
|----------|--------|--------|-------------|
| `/time-off/requests` | GET | ✅ **Verificado y funcionando** | Obtener solicitudes (paginado, filtro por estado, rango de fechas y `policyTypeIds`) |
| Corrección de saldo de vacaciones | POST | ✅ Documentado | Ajustar días disponibles (ADDITION / SUBTRACTION) |

**Control de asistencia (Time Tracking):**

| Endpoint | Método | Estado | Descripción |
|----------|--------|--------|-------------|
| `/time-tracking/entries` | GET | ✅ **Verificado y funcionando** | Leer fichajes de un empleado por rango de fechas |
| `/time-tracking/entries/clockIn` | POST | ✅ Documentado | Registrar entrada (inicio de jornada) |
| `/time-tracking/entries/clockOut` | POST | ✅ Documentado | Registrar salida (fin de jornada) |

**`GET /time-tracking/entries` — parámetros requeridos:**

| Parámetro | Tipo | Descripción |
|-----------|------|-------------|
| `employeeId` | string | **DNI** del empleado (`employeeInternalId`), no el id numérico |
| `startDate` | string (YYYY-MM-DD) | Fecha desde — obligatorio |
| `endDate` | string (YYYY-MM-DD) | Fecha hasta — obligatorio |
| `page` | integer | Obligatorio |
| `limit` | integer | Obligatorio, máximo 50 |

> ⚠️ **Límite de rango:** máximo 31 días por consulta. El período de liquidación de Espert (26/mes anterior al 25/mes actual) tiene exactamente 30 días — entra justo en una sola llamada.

**Estructura de cada registro devuelto:**

```json
{
  "id": 26133050,
  "employeeId": "33405198",
  "userId": 2136730,
  "referenceDate": "2026-05-26",
  "time": "2026-05-26T16:50:35.694Z",
  "type": "START",
  "source": "KIOSK",
  "site": {
    "id": 285747,
    "name": "Planta",
    "location": { "address": "RP2 Km 37, El Pato", "latitude": -34.871, "longitude": -58.174, "tolerance": 100 }
  },
  "comment": null,
  "coordinates": null,
  "autoCloseFallback": null
}
```

**Observaciones importantes del dato real (verificado con PALAVECINO, turno noche):**
- Los registros vienen en pares `START` / `END` por día laborable
- `referenceDate` es la **fecha del turno** (ej: turno que empieza el 26/5 a las 16:50 y termina el 27/5 a la 01:01 → ambos registros tienen `referenceDate: 2026-05-26`)
- `source: "KIOSK"` confirma que los datos provienen de terminales biométricas reales en la Planta
- `time` viene en UTC — hay que convertir a `-03:00` para interpretar el horario local
- Si un empleado no tiene registros (ej: administrativos que no fichan), devuelve `count: 0` con 200 OK
- La cobertura es casi total: en el escaneo del período, la gran mayoría de los 185 empleados activos tiene fichajes

**Planificación horaria (Turnos / Shifts):**

| Endpoint | Método | Estado | Descripción |
|----------|--------|--------|-------------|
| `/shifts/bulk-create` | POST | ✅ Documentado | Cargar/sobreescribir turnos por empleado y fecha (bulk) |

**Puestos y departamentos:**

| Endpoint | Método | Estado | Descripción |
|----------|--------|--------|-------------|
| `/job-positions` | GET/POST/PATCH/DELETE | ✅ Documentado | ABM de puestos laborales |
| `/job-positions/bulk` | GET/POST | ✅ Documentado | Carga masiva de puestos vía Excel |
| `/job-positions/members/bulk` | GET/POST | ✅ Documentado | Asignación masiva de usuarios a puestos |
| `/public/departments` | GET/POST/PATCH/DELETE | ✅ Documentado | ABM de departamentos |
| `/public/departments/{id}/members` | GET/POST | ✅ Documentado | Miembros de un departamento |

**Formularios:**

| Endpoint | Método | Estado | Descripción |
|----------|--------|--------|-------------|
| `/forms` | GET | ✅ Documentado | Obtener respuestas de formularios (paginado, filtro por fecha) |

**Lo que aún NO está disponible vía API:**

| Endpoint | Método | Estado | Descripción |
|----------|--------|--------|-------------|
| Ausencias / faltas | GET | ❌ No existe | No se pueden leer novedades de faltas por API |
| Horas extras | GET | ❌ No existe | No existe endpoint de HE |
| `/payroll` | GET | ❌ No existe | No existe endpoint de liquidación |

> **Conclusión actualizada (verificado junio 2026):**
> - `GET /time-off/requests` **funciona y devuelve datos reales** — 97 solicitudes activas con DNI del empleado, fechas y cantidad de días.
> - Soporta filtros por `policyTypeIds`, `fromDate`, `toDate` y `states` → se puede consultar **exactamente el período de liquidación**.
> - **Tipos de política activos en producción:** `Vacaciones` (id 30371), `Lic. por enfermedad` (id 30367), `Días de estudio` (id 30368), `Salidas anticipadas` (id 183319).
> - Esto cubre **vacaciones y licencias médicas** directamente desde la API — son las novedades más frecuentes del período.
> - **Lo que sigue sin exponerse:** horas extras, faltas injustificadas, suspensiones. Esas novedades se cargan manualmente o vía TXT de Humand.

### 7.1.1 Control de Asistencia — detalle de endpoints

Los endpoints de Time Tracking son de **entrada de datos** (integración con terminales biométricas o sistemas externos), no de consulta.

**`POST /time-tracking/entries/clockIn`** — Registrar inicio de jornada

```json
{
  "employeeId": 1,
  "now": "2024-09-23T08:00:00.010-03:00",
  "comment": "Terminal planta"
}
```

**`POST /time-tracking/entries/clockOut`** — Registrar fin de jornada

```json
{
  "employeeId": 1,
  "now": "2024-09-23T17:00:00.010-03:00",
  "comment": "Terminal planta"
}
```

**Restricciones importantes:**
- No es bulk: cada request = un único registro
- El timestamp debe incluir timezone en ISO 8601 (ej: `-03:00` para Argentina)
- No se permiten dos clock-in o dos clock-out consecutivos sin su par
- Los registros deben ir en orden: primero START, luego END

**`POST /shifts/bulk-create`** — Cargar planificación horaria (turnos)

```json
{
  "employees": [
    {
      "employeeId": "string",
      "days": [
        {
          "date": "2025-05-23",
          "timeSlots": [["09:00", "17:00"]],
          "isWorkday": true
        }
      ]
    }
  ]
}
```

> El campo `isWorkday: false` sin `timeSlots` sirve para marcar días de descanso, útil para integrar con el módulo de vacaciones sin necesitar usar el Time Tracking.

**Rate limit:** 50 req / 60 seg — usar paginación de 100 registros y backoff exponencial.

### 7.2 Estructura real del objeto usuario

Datos confirmados al llamar `GET /users`:

```json
{
  "id": 2136730,
  "employeeInternalId": "33405198",   // DNI del empleado
  "firstName": "ADRIAN",
  "lastName": "PALAVECINO",
  "email": "adripala333@gmail.com",
  "birthdate": "1988-03-16",
  "hiringDate": "2024-05-07",
  "status": "ACTIVE",                 // ACTIVE | DEACTIVATED
  "phoneNumber": "+541159599063",
  "nickname": "Coppola",
  "workdays": ["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY"],
  "fields": [
    { "name": "Legajo", "value": 1167 },
    { "name": "CUIL",   "value": 20 }   // ⚠️ solo el PREFIJO (20/27), NO el CUIL completo
  ],
  "relationships": [
    { "employeeInternalId": "94590867", "name": "BOSS" }
  ],
  "segmentations": [
    { "group": "Sector",     "item": "Producción- Turno A y B" },
    { "group": "Jerarquía",  "item": "Empleado" },
    { "group": "Turno",      "item": "Turno B - Derlis" },
    { "group": "Licencias",  "item": "Vacaciones 14 dias" },
    { "group": "Obra Social","item": "OSPIT" }
  ]
}
```

### 7.3 Mapeo de campos Humand → modelo interno

| Campo Humand | Campo interno | Observaciones |
|-------------|--------------|---------------|
| `employeeInternalId` | `dni` | Número de DNI — clave de cruce con Bejerman |
| `fields[Legajo].value` | `legajoInterno` | Número de legajo interno |
| `fields[CUIL].value` | *(incompleto)* | Solo prefijo CUIL (20 = masc, 27 = fem); **el CUIL completo debe completarse manualmente** |
| `hiringDate` | `fechaIngreso` | Cálculo de antigüedad |
| `birthdate` | `fechaNacimiento` | Dato de legajo |
| `status` | `activo` | `ACTIVE` → true, `DEACTIVATED` → false |
| `relationships[BOSS].employeeInternalId` | referencia al jefe | DNI del jefe directo |
| `segmentations[Sector].item` | mapeo a `Puesto` | Ej: `"Producción- Turno A y B"` → puesto de producción |
| `segmentations[Jerarquía].item` | mapeo a `Categoria` | `Empleado`, `Supervisor`, `Jefe`, `Directorio` |
| `segmentations[Licencias].item` | derecho a vacaciones | `"Vacaciones 14 dias"`, `"Vacaciones 21 dias"` |
| `segmentations[Obra Social].item` | `obraSocial` | Galeno, OSDE, OSPIT, Otra |
| `segmentations[Turno].item` | referencia a turno | Turno A, Turno B, Turno C Noche |
| `workdays` | días hábiles del empleado | Array de días laborables |

### 7.4 Segmentaciones disponibles (catálogo completo verificado)

`GET /segmentations` devuelve todos los grupos configurados en Humand:

| Grupo | Valores |
|-------|---------|
| **Sector** | Administracion, Administracion Planta, Calidad, Cobranzas, Comex, Compras, Contabilidad, Dirección, Facturacion, Finanzas, Horeca, Logistica, Mantenimiento, Marketing y Comunicacion, Pañol, Producción- Turno A y B, RRHH, Sistemas, Supervisores Planta, Tesorería, Ventas, Vigilancia |
| **Jerarquía** | Directorio, Empleado, Jefe, Supervisor |
| **Turno** | Turno A - Cristian, Turno B - Derlis, Turno C Noche |
| **Licencias** | Vacaciones 14 dias, Vacaciones 21 dias, Maternidad, Paternidad, Dias de estudio, Vacaciones sin expiracion |
| **Obra Social** | Galeno, OSDE, OSPIT, Otra |
| **Genero** | Masculino, Femenino |
| **Modalidad de contratacion** | A tiempo completo indeterminado, Por temporada |

### 7.5 Módulo `HumandModule` (NestJS)

```
apps/api/src/humand/
├── humand.service.ts        # Cliente HTTP con autenticación Basic API Key
├── humand-sync.service.ts   # Sincronización de empleados (solo legajos, NO novedades)
├── humand.module.ts
└── dto/
    ├── humand-user.dto.ts
    └── humand-segmentation.dto.ts
```

> `humand-ausencia.dto.ts` queda eliminado — la API no expone ausencias.

### 7.6 Flujo operativo real por período

```
SINCRONIZACIÓN DE LEGAJOS (automática, cron job):
  GET /users paginado → upsert de empleados activos/inactivos
  → Completa: nombre, DNI, legajo, fechaIngreso, sector, jerarquía, obra social
  → ⚠️ CUIL queda incompleto (solo prefijo) — requiere completar manualmente

NOVEDADES DEL PERÍODO — origen mixto:

  ✅ VÍA API — licencias (automático):
    GET /time-off/requests?policyTypeIds=30371,30367,30368&fromDate=...&toDate=...&states=APPROVED
    → Vacaciones (policyTypeId 30371) — importar como LICENCIA_VACACIONES
    → Licencias médicas (policyTypeId 30367) — importar como LICENCIA_ENFERMEDAD
    → Días de estudio (policyTypeId 30368) — importar como FALTA_JUSTIFICADA_CON_GOCE
    → Filtrar solo estado APPROVED antes de importar

  ✅ VÍA API — asistencia y horas extras (automático):
    GET /time-tracking/entries?employeeId={dni}&startDate=2026-05-26&endDate=2026-06-25&page=1&limit=50
    → Devuelve pares START/END por día — fuente: terminales biométricas de Planta ("KIOSK")
    → Con los pares START/END se puede calcular: horas trabajadas por día, días con presencia,
      horas extras (si supera el horario del turno configurado)
    → Cobertura verificada: casi la totalidad de los 185 empleados activos tienen fichajes
    → Administrativos que no fichan devuelven count: 0 — se tratan como mensualizado normal
    → ⚠️ Los timestamps vienen en UTC — convertir a -03:00 para calcular horas correctamente
    → ⚠️ Límite: máximo 31 días por consulta (el período de Espert = 30 días, entra justo)

  ⚠️ MANUAL (sin API disponible):
    → Faltas injustificadas (no hay endpoint — se detectan por ausencia de fichajes vs. días hábiles)
    → Suspensiones
    → Opción: descargar TXT desde la web de Humand y parsearlo

  El liquidador revisa y aprueba todas las novedades antes del cálculo final.
```

### 7.7 Migración a Humand (en curso)

Espert está migrando la gestión de RRHH a Humand. En el estado actual de la migración:
- La API pública ya está operativa y contiene todos los legajos
- Desde la **interfaz web de Humand** se puede descargar un TXT de novedades para subir a Bejerman
- Ese TXT es la pieza clave — si lo podemos parsear, podemos automatizar la carga de novedades

Una vez que la migración esté completa, el flujo ideal sería:  
`Humand web (genera TXT) → nuestra app parsea el TXT → novedades cargadas automáticamente`

### 7.8 Autenticación

```env
HUMAND_API_URL=https://api-prod.humand.co/public/api/v1
HUMAND_API_KEY=<copiar desde L:\Proyectos_IT4W\Espert\rrhh-app-gastos\apps\api\.env>
```

La API Key ya está disponible en el proyecto `rrhh-app-gastos`. Copiarla al `.env` de este proyecto.  
La key viaja únicamente en el backend (`Authorization: Basic {apiKey}`), nunca expuesta al cliente.  
El ID de usuario para `GET /users/{id}` es el **DNI** (`employeeInternalId`), no el ID numérico interno de Humand.

---

## 8. Integración Bejerman

### 8.1 Contexto actual

Bejerman es el ERP de liquidación de sueldos que usan tanto Espert como TADEVA. El proceso actual es completamente manual:

**Flujo actual — Espert:**

```
Espert genera un Excel con todas las novedades del período
        ↓
Ese Excel se entrega a Fernando (operador responsable)
        ↓
Fernando vuelca todos los datos en Bejerman
mediante la carga de un archivo TXT
        ↓
Bejerman detecta automáticamente los parámetros
(todo está parametrizado en Bejerman — conceptos, códigos, empleados)
        ↓
Liquidación procesada en Bejerman
```

**Flujo de transición (en curso):** se está migrando a Humand como sistema de RRHH. Desde Humand ya es posible descargar el TXT de novedades para subir a Bejerman, reemplazando gradualmente el Excel manual.

### 8.2 Situación TADEVA

TADEVA usa el mismo ERP (Bejerman) pero con particularidades operativas importantes:

| Aspecto | Espert | TADEVA |
|---------|--------|--------|
| Período de liquidación | Del 26 al 25 del mes siguiente | Del 16 al 17 del mes siguiente |
| Tipo de liquidación | Mensualizado | Por día y por hora |
| Sistema actual | Humand (en migración) | Sistema propio con limitaciones |
| Límite de descarga de novedades | Sin restricción conocida | **No permite más de un mes** |
| Nivel de automatización | Parcial (en mejora) | Todo muy manual |
| ERP destino | Bejerman | Bejerman |

> **Alcance del MVP:** esta implementación arranca con **Espert**. TADEVA se incorporará en una fase posterior, adaptando el motor de cálculo a liquidación por día/hora y respetando su período diferente.

### 8.3 Objetivo de automatización

El objetivo estratégico es eliminar el proceso manual de Fernando y **automatizar el circuito completo**:

```
Humand (RRHH + novedades)
        ↓  sync automático vía API
Liquidador de Sueldos (nuestra app)
        ↓  cálculo del período
        ↓  cierre y aprobación
        ↓  generación del TXT en formato Bejerman
Bejerman (ERP de liquidación)
        ↓  import del TXT → liquidación procesada
        ↓  resultados reflejados en nuestra app
```

Una vez liquidados los sueldos en Bejerman, los **resultados deben volver a nuestra aplicación** para que queden reflejados y disponibles para reportes y auditoría.

### 8.4 Módulo `BejermanModule` (NestJS)

```
apps/api/src/bejerman/
├── bejerman.service.ts          # Generador del archivo TXT en formato Bejerman
├── bejerman-import.service.ts   # Importador de resultados desde Bejerman (futuro)
├── bejerman.module.ts
└── dto/
    ├── bejerman-txt-row.dto.ts
    └── bejerman-resultado.dto.ts
```

### 8.5 Formato TXT Bejerman

El archivo TXT que consume Bejerman tiene un formato parametrizado: todos los conceptos, códigos y empleados ya están cargados en la configuración de Bejerman. El generador TXT de nuestra app debe respetar ese formato exactamente.

> **Acción requerida en Fase 0:** relevar el formato exacto del TXT que produce actualmente el proceso de Fernando. Solicitar un ejemplo de TXT real generado para una liquidación cerrada.

### 8.6 Pantalla de exportación Bejerman (Frontend)

| Acción | Descripción |
|--------|------------|
| Vista previa del TXT | Mostrar las filas que se van a exportar antes de generar el archivo |
| Descargar TXT | Genera y descarga el archivo listo para subir a Bejerman |
| Historial de exports | Log de qué períodos fueron exportados, por quién y cuándo |

---

## 9. Frontend — pantallas

| Pantalla | Descripción | Rol |
|---------|------------|-----|
| Dashboard | Estado de períodos, alertas, últimas novedades | Todos |
| Empleados / Legajos | ABM: categoría, puesto, fecha ingreso, CUIL, CBU | Liquidador / Admin |
| Puestos | Catálogo: nombre, flag `aplicaPresentismo` | Admin |
| Categorías y escalas | Tabla de básicos por categoría con historial de vigencias | Admin |
| Convenios | Versiones del CCT: %, bases, cuota sindical | Admin |
| Parámetros previsionales | Alícuotas y topes ANSES por período | Admin |
| Feriados | Calendario anual de feriados y no laborables | Admin |
| Novedades | Sincronizar Humand · Revisar · Agregar manual | Liquidador |
| Liquidación | Crear período · Previsualizar · Recalcular · Aprobar · Cerrar | Liquidador / Aprobador |
| Recibos | Ver PDF · Descargar individual y en lote · Publicar en Humand | Liquidador |
| Exportar a Bejerman | Vista previa TXT · Descargar · Historial de exports | Liquidador |
| Reportes | Costo laboral · Histórico por empleado · Resumen por período | Todos |
| Usuarios y auditoría | Roles · Log de cambios · Trazabilidad | Admin / Auditor |

---

## 10. API — módulos NestJS

```
GET/POST/PATCH/DELETE  /empleados
GET/POST/PATCH/DELETE  /puestos
GET/POST/PATCH/DELETE  /categorias
GET/POST/PATCH/DELETE  /categorias/:id/escalas
GET/POST               /convenios
GET/POST               /convenios/:id/versiones
GET/POST/PATCH         /parametros-previsionales
GET/POST               /feriados
GET/POST/PATCH/DELETE  /novedades
POST                   /novedades/sync-humand
GET/POST               /periodos
POST                   /periodos/:id/calcular
POST                   /periodos/:id/aprobar
POST                   /periodos/:id/cerrar
GET                    /liquidaciones
GET                    /liquidaciones/:id/preview
POST                   /recibos/generar/:periodoId
GET                    /recibos/:id/pdf
POST                   /recibos/publicar-humand/:periodoId
GET                    /bejerman/preview/:periodoId
GET                    /bejerman/export/:periodoId        # descarga el TXT
GET                    /bejerman/historial
GET                    /reportes/periodo/:periodoId
GET                    /reportes/empleado/:empleadoId
GET                    /auditoria
```

---

## 11. Fases de implementación

### Fase 0 — Relevamiento (1–2 semanas)

**Integración Humand (resultados de prueba real — junio 2026):**
- [x] API Key de Humand disponible y funcionando — `rrhh-app-gastos/apps/api/.env`
- [x] Confirmado: `GET /users` devuelve 191 empleados con DNI, legajo, fecha ingreso, sector, jerarquía, obra social, turno
- [x] Confirmado: la API **NO** expone ausencias, horas extras ni novedades del período
- [ ] **Definir estrategia para el CUIL completo** — Humand solo devuelve el prefijo (20/27); opciones: completar manualmente, calcular dígito verificador desde DNI, o importar desde Bejerman
- [ ] **Obtener un TXT descargado desde la web de Humand** — revisar su formato para evaluar si es parseable automáticamente
- [ ] Mapear segmentaciones de Humand (Sector, Jerarquía) → Puesto y Categoría interna de Espert

**Bejerman:**
- [ ] **Relevar formato exacto del TXT de Bejerman** — solicitar ejemplo de TXT real a Fernando
- [ ] Confirmar códigos de conceptos que usa Bejerman (básico, antigüedad, presentismo, HE, aportes)

**Reglas de negocio:**
- [ ] Cargar tabla de categorías y escala de básicos (Excel/CSV)
- [ ] Confirmar CCT exacto y cargar versión inicial del convenio con sus reglas
- [ ] Definir lista completa de puestos y cuáles aplican presentismo (confirmar que Administrativos = NO)
- [ ] Definir política de redondeo (centavos, truncar vs. redondear)
- [ ] Confirmar alícuota patronal (PyME vs. gran empresa)
- [ ] Confirmar modalidad: mensualizados, ¿hay jornalizados o quincenas?
- [ ] Decidir hosting (on-premise vs. nube) y política de backup

### Fase 1 — Núcleo del sistema (4–6 semanas)

- [ ] Setup del monorepo (pnpm workspaces, Turborepo, docker-compose)
- [ ] Schema Prisma + migraciones iniciales
- [ ] ABM de Empleados, Puestos, Categorías, EscalaSalarial
- [ ] ABM de ConvenioColectivo + ConvenioVersion
- [ ] ABM de ParametroPrevisional
- [ ] Tabla de feriados con carga masiva por año
- [ ] Motor de cálculo con Decimal.js (sin horas extras por ahora)
- [ ] Novedades manuales (sin Humand aún)
- [ ] Período de liquidación: abrir, calcular, previsualizar
- [ ] Auth JWT + roles (Admin, Liquidador, Aprobador, Auditor)
- [ ] Frontend básico: legajos, convenios, escalas, novedades manuales

### Fase 2 — Humand + recibos PDF (3–4 semanas)

- [ ] Módulo `HumandModule` con cliente HTTP + autenticación
- [ ] Sincronización de empleados desde Humand (`humandId`)
- [ ] Sincronización de novedades del período desde Humand
- [ ] Pantalla de revisión de novedades importadas
- [ ] Generación de recibos PDF (art. 140 LCT + Ley 27.802)
  - Cabecera: empleador (razón social, CUIT, inscripción patronal)
  - Datos del empleado: nombre, CUIL, categoría, CCT, fecha ingreso
  - Período y fecha de pago
  - Desglose de conceptos remunerativos y no remunerativos
  - Descuentos
  - Neto a cobrar
  - Contribuciones patronales (informativo, desde 2026)
- [ ] Almacenamiento de PDFs y descarga individual/lote
- [ ] **Publicación de recibos en Humand** vía `POST /users/{employeeInternalId}/documents/files` (multipart, `folderId` a confirmar con Humand)

### Fase 3 — Cierre, control y exportación Bejerman (3–4 semanas)

- [ ] Horas extras (HE común, especial, feriado) en el motor
- [ ] Vacaciones: cálculo proporcional + línea en recibo
- [ ] SAC: cálculo en junio y diciembre + proporcional al egreso
- [ ] Cierre inmutable del período (snapshot de parámetros)
- [ ] **Módulo `BejermanModule`**: generador del TXT en formato exacto relevado en Fase 0
- [ ] **Pantalla de exportación Bejerman**: vista previa · descarga del TXT · historial de exports
- [ ] Publicación de recibos en Humand (si el endpoint está disponible)
- [ ] Módulo de auditoría completo
- [ ] Reportes: costo laboral por período, histórico por empleado
- [ ] Roles y segregación de funciones (quien carga ≠ quien aprueba)

### Fase 4 — Fiscal y complementos (roadmap, por definir)

- [ ] Impuesto a las Ganancias 4.ª categoría
- [ ] Libro de Sueldos Digital (AFIP/ARCA)
- [ ] SICOSS / Formulario 931
- [ ] Archivo de acreditación bancaria
- [ ] Liquidación de vacaciones (anticipo separado)
- [ ] Liquidación final e indemnizaciones
- [ ] **Importación de resultados desde Bejerman** hacia nuestra app (cierre del circuito)

---

## 12. Riesgos y decisiones pendientes

| Tema | Acción requerida |
|------|-----------------|
| CCT exacto aplicable | Confirmar si aplica CCT 410/05 o variante de acuerdo; cargar reglas exactas |
| Base del presentismo | Confirmar si es sobre básico solo o básico + antigüedad |
| Definición de "perder" presentismo | ¿1 falta injustificada ya lo quita, o hay tolerancia? |
| Tipos de falta en Humand | Relevar taxonomía real de ausencias que expone la API |
| Horas extras nocturnas | Confirmar si aplican y su recargo según CCT |
| Modalidad de pago | Confirmar 100% mensualizados o hay jornalizados |
| Política de redondeo | Definir: truncar o redondear a 2 decimales en cada concepto |
| Alícuota patronal | Confirmar tipo de empleador (PyME registrada = alícuota reducida) |
| Infraestructura | On-premise (servidor propio) o nube (Render, Railway, AWS) |
| Credenciales Humand | API Key disponible en `rrhh-app-gastos/apps/api/.env` — solo copiarla al nuevo proyecto |
| SSO Humand | La integración de login con Humand está pendiente de confirmar (ver `humand-sso-integracion.md`) |
| Publicación de recibos en Humand | ✅ Endpoint confirmado en el Manual V5: `POST /users/{employeeInternalId}/documents/files` (multipart/form-data). Soporta firma digital con `signatureStatus: PENDING`. Requiere obtener el `folderId` de la carpeta destino desde el panel admin de Humand. |
| **CUIL incompleto en Humand** | **La API de Humand solo devuelve el prefijo CUIL (20/27), no el CUIL completo — definir estrategia: completar manualmente, calcularlo desde DNI+prefijo, o pedir a AFIP** |
| **Novedades parcialmente disponibles vía API** | ✅ `GET /time-off/requests` funciona — cubre vacaciones (id 30371), licencias médicas (id 30367) y días de estudio (id 30368). ❌ Faltas injustificadas, HE y suspensiones aún no tienen endpoint: se cargan manualmente o vía TXT de Humand. **Pendiente: solicitar a Humand endpoint de lectura de registros de asistencia (Time Tracking) — ver `docs/humand-solicitud-endpoints.md`** |
| **TXT de novedades de Humand** | Obtener un TXT real descargado desde la web de Humand para entender su formato y evaluar si se puede parsear automáticamente |
| **Formato TXT Bejerman** | **Obtener un TXT real de Fernando para reproducir el formato exacto** |
| **Códigos de conceptos Bejerman** | **Mapear cada concepto del liquidador (básico, HE, aportes, etc.) al código interno de Bejerman** |
| **Importación de resultados desde Bejerman** | Definir si Bejerman expone API o si hay que parsear un archivo de salida |
| **TADEVA — alcance futuro** | Período diferente (16–17), liquidación por día/hora, límite de 1 mes en descarga de novedades — requiere análisis propio antes de iniciar |

---

## 13. Roadmap futuro (post-MVP)

- **Ganancias 4.ª categoría:** retención mensual con tablas AFIP, escala progresiva, deducciones personales
- **Libro de Sueldos Digital:** integración con AFIP/ARCA
- **SICOSS / F.931:** exportación de declaración jurada de cargas sociales
- **Archivo bancario:** formato SEPA o el definido por el banco de Espert
- **Liquidación final:** integración por egreso, cálculo de indemnización
- **App móvil o portal de empleados:** visualización de recibos propios
- **Importación de resultados Bejerman:** cerrar el circuito trayendo los datos liquidados de vuelta a la app para reportes unificados
- **TADEVA:** incorporar la segunda empresa al sistema, adaptando el motor a liquidación por día/hora y el período del 16 al 17; atender la limitación del sistema actual (máximo 1 mes de novedades descargables)

---

## Referencias

- **PDF base:** `documentation/Liquidador_de_Sueldos_Plan_y_Arquitectura.pdf`
- **Humand API:** `L:\Proyectos_IT4W\Espert\rrhh-app-gastos\docs\humand-api-posibilidades.md`
- **Humand SSO:** `L:\Proyectos_IT4W\Espert\rrhh-app-gastos\docs\humand-sso-integracion.md`
- **Stack de referencia:** `L:\Proyectos_IT4W\Espert\FacturacionAutomatica`
- CCT 410/05 (SUETRA) — boletinoficial.gob.ar
- Art. 140 LCT + Ley 27.802 (modernización laboral, marzo 2026)
- Bases imponibles ANSES — actualización mensual por movilidad (Decreto 274/2024)
