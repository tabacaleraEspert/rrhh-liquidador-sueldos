# Pendientes — Liquidador de Sueldos
## Tabacalera Espert S.A.

> Documento de seguimiento de gestiones necesarias para completar las fases bloqueadas.
> Actualizar con cada resolución.
> Última actualización: 2026-06-11

---

## Resumen ejecutivo

| # | Pendiente | Responsable | Desbloquea | Prioridad |
|---|-----------|-------------|------------|-----------|
| P1 | TXT de ejemplo exportado desde Bejerman | Fernando | Fase 3.2 | 🔴 Alta |
| P2 | CBU de todos los empleados (export Bejerman) | Fernando | Fase 5 | 🔴 Alta |
| P3 | ¿Qué banco acredita los sueldos? | Administración | Fase 5 | 🔴 Alta |
| P4 | ¿Hay empleados alcanzados por Ganancias 4ta? | Contaduría | Fases 4.2 y 4.3 | 🟡 Media |
| P5 | Certificado digital AFIP + CUIT habilitado para web services | Contador / estudio | Fases 4.2, 4.3, 4.4 online | 🟡 Media |
| P6 | `folderId` Humand Documents para publicar recibos | RRHH / Humand | Fase 3.1 (publicación) | 🟠 Baja |

---

## Detalle por pendiente

---

### P1 — TXT de ejemplo Bejerman

**Estado:** ❌ Sin resolver  
**Responsable:** Fernando  
**Desbloquea:** Fase 3.2 — Exportación Bejerman

**Qué se necesita:**
Que Fernando exporte desde Bejerman un archivo TXT de liquidación de cualquier período pasado (puede ser anonimizado). Con ese archivo se puede determinar:

- Estructura exacta: campos, orden, longitudes fijas o delimitador
- Códigos de concepto que usa Bejerman (pueden diferir de los códigos internos del liquidador)
- Encoding del archivo (Latin-1, UTF-8, CP1252, etc.)
- Cabecera, registros de detalle y registro de pie (si existen)

**Impacto si no se resuelve:**  
El servicio `BejermanExportService` no se puede implementar. La exportación para el estudio contable/ERP sigue siendo manual.

**Tiempo estimado de implementación una vez desbloqueado:** 1 día.

---

### P2 — CBU de los empleados

**Estado:** ❌ Sin resolver  
**Responsable:** Fernando  
**Desbloquea:** Fase 5 — Pago bancario

**Qué se necesita:**
Los CBU de los ~191 empleados activos. Hoy están cargados en Bejerman. Opciones:
- Exportar desde Bejerman a Excel/CSV con legajo + nombre + CBU
- O que Fernando envíe una planilla con esos datos

**Trabajo técnico asociado:**
Una vez recibidos los CBU hay que:
1. Agregar campo `cbu` al modelo `Empleado` en Prisma (migración de DB)
2. Agregar el campo en la UI de edición de empleado
3. Importar los CBU masivamente (endpoint bulk o seed desde CSV)

**Impacto si no se resuelve:**  
No se puede generar el archivo de acreditación bancaria. El pago de sueldos sigue siendo manual en el homebanking.

---

### P3 — ¿Qué banco acredita los sueldos?

**Estado:** ❌ Sin resolver  
**Responsable:** Administración  
**Desbloquea:** Fase 5 — Pago bancario (en conjunto con P2)

**Qué se necesita:**
Confirmar con qué banco opera Espert para el pago de sueldos (Banco Nación, Galicia, BBVA, Santander, ICBC, etc.).

**Por qué importa:**  
Cada banco tiene su propio formato de archivo de acreditación de haberes:
- **Banco Nación:** formato SEPYME / layout propio
- **Galicia:** layout específico Galicia Empresas
- **BBVA / Santander / otros:** layouts distintos

No se puede implementar el generador hasta saber el banco.

**Impacto si no se resuelve:**  
Ídem P2 — el pago bancario no se puede automatizar.

---

### P4 — ¿Hay empleados alcanzados por Ganancias 4ta categoría?

**Estado:** ❌ Sin resolver  
**Responsable:** Contaduría  
**Desbloquea:** Fases 4.2 (SIRADIG) y 4.3 (Retención + F.649)

**Qué se necesita:**
Confirmación de si algún empleado de Espert supera el Mínimo No Imponible (MNI) de Ganancias 4ta categoría y está sujeto a retención mensual.

**Escenarios:**
- **Si nadie está alcanzado:** las fases 4.2 y 4.3 quedan fuera del scope del MVP. No se implementan.
- **Si hay empleados alcanzados:** hay que implementar el cálculo de retención acumulada mensual y la constancia anual F.649.

**Nota técnica:**  
El MNI 2025/2026 fue actualizado varias veces por AFIP. Con sueldos básicos CCT 410/05 típicos de la industria tabacalera, es posible que ninguno supere el umbral, pero Contaduría tiene esa certeza.

---

### P5 — Certificado digital AFIP + CUIT habilitado para web services

**Estado:** ❌ Sin resolver  
**Responsable:** Contador / estudio contable  
**Desbloquea:** Fases 4.2 (SIRADIG), 4.3 (Ganancias), 4.4 (validación CUIL online vs. padrón ARCA)

**Qué se necesita:**
Para conectarse a los web services de AFIP/ARCA se requiere:
1. Certificado digital X.509 generado y firmado por AFIP (lo tramita el representante legal o el contador autorizado)
2. CUIT de Espert habilitado para los servicios:
   - `wscdc` — Constancia de Datos del Contribuyente (para CUIL online)
   - `wssiradig` — consulta deducciones empleados (para Ganancias)

**Importante:**  
Este pendiente solo aplica si P4 se resuelve con "sí hay empleados alcanzados". Si nadie paga Ganancias, este certificado solo sería necesario para la validación online de CUILes (que es opcional — la validación local por algoritmo ya funciona).

---

### P6 — folderId Humand Documents

**Estado:** ❌ Sin resolver  
**Responsable:** RRHH / equipo Humand  
**Desbloquea:** Fase 3.1 — Publicación de recibos en Humand (el PDF ya se genera, falta publicarlo)

**Qué se necesita:**
El ID de la carpeta en Humand Documents donde deben subirse los recibos de sueldo para que los empleados los vean y firmen digitalmente.

**Cómo obtenerlo:**
- Desde el panel de administración de Humand, en la sección Documents, crear o identificar la carpeta de "Recibos de sueldo" y copiar su ID (suele estar en la URL o en los detalles del folder).
- Alternativamente: hacer una llamada `GET /documents/folders` con el token de Humand y ver qué carpetas existen.

**Impacto si no se resuelve:**  
Los recibos PDF se generan correctamente y se pueden descargar desde esta app, pero no se publican automáticamente en Humand para que el empleado los vea y firme. El envío sigue siendo manual.

---

## Fases que NO tienen pendientes externos

Las siguientes fases están completamente implementadas y no requieren ninguna gestión externa:

| Fase | Estado |
|------|--------|
| Fase 0 — Scaffold + Empleados + UI | ✅ Completa |
| Fase 1 — Datos maestros | ✅ Completa |
| Fase 2 — Motor de cálculo | ✅ Completa |
| Fase 3.1 — Recibos PDF (generación y descarga) | ✅ Completa |
| Fase 3.3 — F.931 archivo SICOSS | ✅ Completa |
| Fase 4.1 — Libro de Sueldos Digital (LSD) | ✅ Completa |
| Fase 4.4 — Validación CUIL algoritmo local | ✅ Completa |
| Fase 6 — Reportes avanzados + Excel | ✅ Completa |

---

## Fases fuera del MVP

| Fase | Motivo |
|------|--------|
| Fase 7 — TADEVA | Segunda empresa, régimen distinto (día/hora). Se implementa después del MVP de Espert. |
