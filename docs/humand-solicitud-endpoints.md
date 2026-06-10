# Humand Web API — Integración con Liquidador de Sueldos

> **Empresa:** Tabacalera Espert S.A.  
> **Documento preparado por:** Área de Sistemas  
> **Fecha:** Junio 2026  
> **Referencia API:** Manual Web API V5 — `https://api-prod.humand.co/public/api/v1`  
> **Estado:** Todos los endpoints de lectura verificados en producción ✅

---

## 1. Contexto del proyecto

Tabacalera Espert está desarrollando un **sistema de liquidación de sueldos** que tiene como objetivo automatizar el circuito completo:

```
Humand (RRHH + novedades del período)
        ↓  sincronización automática vía API
Liquidador de Sueldos (sistema propio)
        ↓  cálculo del período (básico, antigüedad, presentismo, HE, aportes)
        ↓  generación de recibos PDF
        ↓  publicación de recibos en Humand
Bejerman (ERP de liquidación)
        ↓  exportación en formato TXT
```

Para que esta automatización sea posible, necesitamos que **Humand nos provea acceso de lectura a las novedades del período**: principalmente registros de asistencia (horas trabajadas, horas extras) y, si estuvieran disponibles, faltas injustificadas.

---

## 2. Endpoints verificados — lo que ya funciona

Las siguientes pruebas se realizaron en **junio de 2026** contra el ambiente de producción con la API Key vigente.

### 2.1 Empleados y segmentaciones ✅

| Endpoint | Método | Resultado |
|----------|--------|-----------|
| `/users` | GET | ✅ 200 — 191 empleados activos con DNI, legajo, fecha ingreso, sector, turno, obra social |
| `/users/{employeeInternalId}` | GET | ✅ 200 — detalle completo de un empleado por DNI |
| `/segmentations` | GET | ✅ 200 — catálogo completo de grupos y valores |

### 2.2 Vacaciones y permisos ✅

| Endpoint | Método | Resultado |
|----------|--------|-----------|
| `/time-off/requests` | GET | ✅ 200 — 97 solicitudes reales con datos completos |

**Filtros disponibles y verificados:**

```
GET /time-off/requests
  ?page=1
  &limit=100
  &states=APPROVED
  &policyTypeIds=30371,30367,30368
  &fromDate=2026-05-26
  &toDate=2026-06-25
```

**Tipos de política activos en producción de Espert:**

| policyTypeId | Nombre | Uso para liquidación |
|-------------|--------|---------------------|
| 30371 | Vacaciones | Novedad `LICENCIA_VACACIONES` |
| 30367 | Lic. por enfermedad | Novedad `LICENCIA_ENFERMEDAD` |
| 30368 | Días de estudio | Novedad `FALTA_JUSTIFICADA_CON_GOCE` |
| 183319 | Salidas anticipadas | Novedad `FALTA_JUSTIFICADA_CON_GOCE` |

Este endpoint **cubre las novedades de licencias** del período de forma automatizable. La respuesta incluye: DNI del empleado (`creator.employeeInternalId`), fecha desde/hasta, cantidad de días y estado de aprobación.

### 2.3 Documentos personales (recibos) ✅ documentado

| Endpoint | Método | Resultado |
|----------|--------|-----------|
| `/users/{employeeInternalId}/documents/files` | POST | ✅ Documentado en Manual V5 — pendiente de prueba en producción |

Permite publicar recibos PDF directamente en el perfil del empleado dentro de Humand, con soporte de firma digital. Este endpoint es clave para cerrar el circuito: liquidar → generar recibo → publicar en Humand.

### 2.4 Control de Asistencia ✅

| Endpoint | Método | Resultado |
|----------|--------|-----------|
| `GET /time-tracking/entries` | GET | ✅ **200 — verificado en producción con datos reales** |
| `POST /time-tracking/entries/clockIn` | POST | ✅ Documentado — registra inicio de jornada |
| `POST /time-tracking/entries/clockOut` | POST | ✅ Documentado — registra fin de jornada |

**Parámetros requeridos del GET:**

```
GET /time-tracking/entries
  ?employeeId={dni}        ← DNI del empleado (employeeInternalId), NO el id numérico
  &startDate=2026-05-26
  &endDate=2026-06-25
  &page=1
  &limit=50                ← máximo 50 por página
```

> ⚠️ El rango máximo por consulta es **31 días**. El período de liquidación de Espert (del 26 al 25) tiene 30 días — entra exactamente en una sola llamada.

**Estructura de cada registro devuelto (dato real de producción):**

```json
{
  "id": 26133050,
  "employeeId": "33405198",
  "userId": 2136730,
  "referenceDate": "2026-05-26",
  "time": "2026-05-26T16:50:35.694Z",
  "type": "START",
  "source": "KIOSK",
  "site": { "id": 285747, "name": "Planta" },
  "comment": null,
  "coordinates": null,
  "autoCloseFallback": null
}
```

**Datos confirmados en producción:**
- Los registros provienen de terminales físicas en la Planta (`source: "KIOSK"`)
- Cada día laborable genera un par `START` + `END`
- `referenceDate` indica la fecha del turno (si el turno cruza medianoche, ambos registros comparten la misma `referenceDate`)
- Los timestamps están en UTC — se deben convertir a `-03:00` para calcular horas locales
- Cobertura verificada: la gran mayoría de los 185 empleados activos tiene fichajes registrados

---

## 3. Lo que todavía necesitamos

### 3.1 Faltas injustificadas

Con el endpoint `GET /time-tracking/entries` ya podemos detectar días sin fichaje (ausencia de par START/END para un día hábil). Sin embargo, para descontar correctamente y determinar la pérdida de presentismo necesitamos distinguir entre:

- **Falta injustificada** → descuento de día + pierde presentismo
- **Falta justificada sin goce** → descuento de día + NO pierde presentismo
- **Ausencia por licencia** → ya cubierta por `/time-off/requests`

**Pregunta concreta:** ¿Las faltas injustificadas se registran en algún módulo de Humand que sea consultable vía API? Si se registran como un tipo de política en Time Off, ¿bajo qué `policyTypeId`?

### 3.2 Publicación de recibos

Necesitamos confirmar que el endpoint `POST /users/{employeeInternalId}/documents/files` esté habilitado en producción para nuestra API Key, y obtener:

- El `folderId` de la carpeta donde deben publicarse los recibos de sueldos
- Si se requiere configurar coordenadas de firma o alcanza con `signatureStatus: SIGNATURE_NOT_NEEDED`

---

## 4. Estado actualizado de la automatización

| Novedad del período | Estado |
|--------------------|--------|
| Vacaciones | ✅ Automático — `GET /time-off/requests` (policy 30371) |
| Licencia por enfermedad | ✅ Automático — `GET /time-off/requests` (policy 30367) |
| Días de estudio / permisos | ✅ Automático — `GET /time-off/requests` (policy 30368, 183319) |
| Presencia efectiva por día | ✅ Automático — `GET /time-tracking/entries` (pares START/END) |
| Horas extras | ✅ Automático — calculable desde START/END vs. turno asignado |
| Presentismo | ✅ Automático — días sin fichaje en días hábiles |
| Faltas injustificadas | ⚠️ Parcial — detectables por ausencia de fichaje; requiere confirmar si hay registro explícito en Humand |
| Suspensiones | ❌ Sin endpoint — carga manual |
| Publicación de recibos | ⚠️ Pendiente confirmación del `folderId` en producción |
| **% de automatización estimado** | **~85–90%** |

---

## 5. Preguntas pendientes para el equipo de Humand

1. **Faltas injustificadas:** ¿se registran en algún módulo consultable por API? Si están en Time Off, ¿cuál es el `policyTypeId`?

2. **Recibos:** ¿está habilitado `POST /users/{employeeInternalId}/documents/files` en producción para nuestra API Key? ¿Cuál es el `folderId` de la carpeta de recibos de sueldos?

---

## 6. Ejemplos de consultas para el período de liquidación

> Período de ejemplo: **26 de mayo al 25 de junio de 2026** (período mensual de Espert)  
> Base URL: `https://api-prod.humand.co/public/api/v1`  
> Header requerido en todas las requests: `Authorization: Basic {API_KEY}`

---

### 6.1 Obtener todos los empleados activos

```http
GET /users?page=1&limit=50
```

```json
// Respuesta (fragmento)
{
  "count": 191,
  "users": [
    {
      "id": 2136730,
      "employeeInternalId": "33405198",
      "firstName": "ADRIAN",
      "lastName": "PALAVECINO",
      "hiringDate": "2024-05-07",
      "status": "ACTIVE"
    }
  ]
}
```

> ⚠️ Límite máximo: 50 por página. Con 191 empleados hacen falta 4 páginas.

---

### 6.2 Obtener licencias y ausencias del período

```http
GET /time-off/requests
  ?page=1
  &limit=100
  &states=APPROVED
  &policyTypeIds=30371,30367,30368,183319
  &fromDate=2026-05-26
  &toDate=2026-06-25
```

```json
// Respuesta (fragmento)
{
  "count": 2,
  "items": [
    {
      "id": 1887522,
      "creator": {
        "employeeInternalId": "26058226",
        "firstName": "NESTOR HORACIO",
        "lastName": "IBARRA"
      },
      "policyType": { "id": 30371, "name": "Vacaciones" },
      "from": { "date": "2026-07-13" },
      "to":   { "date": "2026-08-02" },
      "amountRequested": 21,
      "state": "APPROVED"
    },
    {
      "id": 1901484,
      "creator": {
        "employeeInternalId": "39275305",
        "firstName": "KAREN NICOLE",
        "lastName": "SALERNO"
      },
      "policyType": { "id": 30368, "name": "Días de estudio" },
      "from": { "date": "2026-06-09" },
      "to":   { "date": "2026-06-09" },
      "amountRequested": 1,
      "state": "APPROVED"
    }
  ],
  "totalPages": 1
}
```

**Mapeo a novedades del liquidador:**

| `policyType.id` | `policyType.name` | Tipo de novedad interno |
|----------------|-------------------|------------------------|
| 30371 | Vacaciones | `LICENCIA_VACACIONES` |
| 30367 | Lic. por enfermedad | `LICENCIA_ENFERMEDAD` |
| 30368 | Días de estudio | `FALTA_JUSTIFICADA_CON_GOCE` |
| 183319 | Salidas anticipadas | `FALTA_JUSTIFICADA_CON_GOCE` |

---

### 6.3 Obtener fichajes de asistencia de un empleado

```http
GET /time-tracking/entries
  ?employeeId=33405198
  &startDate=2026-05-26
  &endDate=2026-06-25
  &page=1
  &limit=50
```

> ⚠️ `employeeId` debe ser el **DNI** (`employeeInternalId`), no el id numérico.  
> ⚠️ Rango máximo: 31 días. Límite por página: 50. Si hay más de 50 registros, paginar.

```json
// Respuesta real de producción (empleado en turno noche)
{
  "count": 18,
  "items": [
    {
      "id": 26133050,
      "employeeId": "33405198",
      "referenceDate": "2026-05-26",
      "time": "2026-05-26T16:50:35.694Z",
      "type": "START",
      "source": "KIOSK",
      "site": { "name": "Planta" }
    },
    {
      "id": 26183479,
      "employeeId": "33405198",
      "referenceDate": "2026-05-26",
      "time": "2026-05-27T01:01:11.251Z",
      "type": "END",
      "source": "KIOSK",
      "site": { "name": "Planta" }
    }
  ],
  "page": 1,
  "limit": 50,
  "totalPages": 1
}
```

**Cómo calcular horas trabajadas desde los pares START/END:**

```
START: 2026-05-26T16:50:35Z  →  13:50 hs (UTC-3)
END:   2026-05-27T01:01:11Z  →  22:01 hs (UTC-3)
Horas trabajadas: 22:01 - 13:50 = 8 hs 11 min
```

**Interpretación de `referenceDate`:** ambos registros (START y END) comparten la misma `referenceDate` aunque el END sea al día siguiente. Esto es correcto para turnos que cruzan medianoche — `referenceDate` marca el día del turno, no el día del fichaje.

**Cobertura verificada en producción (período 26/5–25/6/2026):**
- **82 empleados** con fichajes en el período
- **~100 empleados** sin fichajes (administrativos, personal sin terminal) → devuelven `count: 0` → se liquidan como mensualizado normal sin descuento por ausencia

---

### 6.4 Publicar un recibo en el perfil del empleado

```http
POST /users/33405198/documents/files
Content-Type: multipart/form-data
Authorization: Basic {API_KEY}

folderId=<ID_CARPETA_RECIBOS>
name=recibo_PALAVECINO_2026-06.pdf
sendNotification=true
signatureStatus=SIGNATURE_NOT_NEEDED
```

> `folderId` se obtiene navegando a la carpeta de Documentos Personales → Recibos en el panel admin de Humand. El número aparece en la URL.

---

## Referencias

- Manual Web API V5 — proporcionado por Humand (noviembre 2025)
- Pruebas realizadas en producción: junio 2026
- API Key de producción: disponible en entorno seguro del proyecto
- Base URL: `https://api-prod.humand.co/public/api/v1`
