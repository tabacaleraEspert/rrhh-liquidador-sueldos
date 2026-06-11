import { randomBytes } from 'node:crypto'
import { BasePresentismo, PrismaClient, TipoFeriado } from '@prisma/client'
import bcrypt from 'bcrypt'

const prisma = new PrismaClient()

function generatePassword(): string {
  return randomBytes(16).toString('base64url')
}

const FERIADOS_NACIONALES_2025 = [
  { fecha: '2025-01-01', nombre: 'Año Nuevo' },
  { fecha: '2025-03-03', nombre: 'Carnaval' },
  { fecha: '2025-03-04', nombre: 'Carnaval' },
  { fecha: '2025-03-24', nombre: 'Día Nacional de la Memoria por la Verdad y la Justicia' },
  { fecha: '2025-04-02', nombre: 'Día del Veterano y de los Caídos en Malvinas' },
  { fecha: '2025-04-18', nombre: 'Viernes Santo' },
  { fecha: '2025-05-01', nombre: 'Día del Trabajador' },
  { fecha: '2025-05-25', nombre: 'Día de la Revolución de Mayo' },
  { fecha: '2025-06-20', nombre: 'Paso a la Inmortalidad del Gral. Manuel Belgrano' },
  { fecha: '2025-07-09', nombre: 'Día de la Independencia' },
  { fecha: '2025-08-18', nombre: 'Paso a la Inmortalidad del Gral. José de San Martín' },
  { fecha: '2025-10-12', nombre: 'Día del Respeto a la Diversidad Cultural' },
  { fecha: '2025-11-20', nombre: 'Día de la Soberanía Nacional' },
  { fecha: '2025-12-08', nombre: 'Inmaculada Concepción de María' },
  { fecha: '2025-12-25', nombre: 'Navidad' },
]

const FERIADOS_NACIONALES_2026 = [
  { fecha: '2026-01-01', nombre: 'Año Nuevo' },
  { fecha: '2026-02-16', nombre: 'Carnaval' },
  { fecha: '2026-02-17', nombre: 'Carnaval' },
  { fecha: '2026-03-24', nombre: 'Día Nacional de la Memoria por la Verdad y la Justicia' },
  { fecha: '2026-04-02', nombre: 'Día del Veterano y de los Caídos en Malvinas' },
  { fecha: '2026-04-03', nombre: 'Viernes Santo' },
  { fecha: '2026-05-01', nombre: 'Día del Trabajador' },
  { fecha: '2026-05-25', nombre: 'Día de la Revolución de Mayo' },
  { fecha: '2026-06-20', nombre: 'Paso a la Inmortalidad del Gral. Manuel Belgrano' },
  { fecha: '2026-07-09', nombre: 'Día de la Independencia' },
  { fecha: '2026-08-17', nombre: 'Paso a la Inmortalidad del Gral. José de San Martín' },
  { fecha: '2026-10-12', nombre: 'Día del Respeto a la Diversidad Cultural' },
  { fecha: '2026-11-20', nombre: 'Día de la Soberanía Nacional' },
  { fecha: '2026-12-08', nombre: 'Inmaculada Concepción de María' },
  { fecha: '2026-12-25', nombre: 'Navidad' },
]

// Categorías CCT 410/05 (SUETRA) — datos de ejemplo, reemplazar con valores reales
const CATEGORIAS = [
  { codigo: '01', nombre: 'Operario Inicial', descripcion: 'Personal en período de prueba o recién incorporado' },
  { codigo: '02', nombre: 'Operario', descripcion: 'Operario general de producción' },
  { codigo: '03', nombre: 'Operario Calificado', descripcion: 'Operario con más de 2 años de antigüedad en el puesto' },
  { codigo: '04', nombre: 'Operario Especializado', descripcion: 'Operario con habilidades técnicas específicas' },
  { codigo: '05', nombre: 'Mantenimiento', descripcion: 'Personal de mantenimiento mecánico/eléctrico' },
  { codigo: '06', nombre: 'Supervisor de Línea', descripcion: 'Supervisor de línea de producción' },
  { codigo: '07', nombre: 'Encargado de Sección', descripcion: 'Encargado de sección o área productiva' },
  { codigo: 'ADM', nombre: 'Administrativo', descripcion: 'Personal administrativo general' },
  // Jerarquías reales de Humand Espert — nombres exactos para que el sync auto-asigne categoría
  { codigo: 'EMP', nombre: 'Empleado', descripcion: 'Personal operativo general (jerarquía Humand: Empleado)' },
  { codigo: 'SUP', nombre: 'Supervisor de linea', descripcion: 'Supervisor de línea de producción (jerarquía Humand: Supervisor de linea)' },
  { codigo: 'JEF', nombre: 'Jefe', descripcion: 'Jefe de área o sector (jerarquía Humand: Jefe)' },
  { codigo: 'DIR', nombre: 'Directorio', descripcion: 'Personal de dirección (jerarquía Humand: Directorio)' },
]

// Salarios de ejemplo vigentes desde enero 2025 (en pesos argentinos)
// IMPORTANTE: reemplazar con las escalas salariales reales del CCT 410/05
const ESCALAS_2025: Record<string, number> = {
  '01': 850_000,
  '02': 950_000,
  '03': 1_050_000,
  '04': 1_150_000,
  '05': 1_100_000,
  '06': 1_400_000,
  '07': 1_600_000,
  ADM: 980_000,
  EMP: 950_000,
  SUP: 1_400_000,
  JEF: 1_800_000,
  DIR: 2_500_000,
}

async function main() {
  const existingAdmin = await prisma.usuario.findUnique({ where: { email: 'admin@espert.test' } })

  if (!existingAdmin) {
    const plainPassword = generatePassword()
    const passwordHash = await bcrypt.hash(plainPassword, 10)

    await prisma.usuario.create({
      data: {
        email: 'admin@espert.test',
        nombre: 'Administrador',
        passwordHash,
        rol: 'ADMIN',
        activo: true,
      },
    })
    console.log(`✅ Usuario admin creado: admin@espert.test`)
    console.log(`🔑 Password inicial (solo se muestra una vez): ${plainPassword}`)
    console.log(`   Cambiala inmediatamente después del primer login.`)
  } else {
    console.log(`ℹ️  Usuario admin ya existe: admin@espert.test (password no modificada)`)
  }

  for (const cat of CATEGORIAS) {
    const categoria = await prisma.categoria.upsert({
      where: { codigo: cat.codigo },
      update: { nombre: cat.nombre, descripcion: cat.descripcion },
      create: { codigo: cat.codigo, nombre: cat.nombre, descripcion: cat.descripcion, activa: true },
    })

    const vigenciaDesde = new Date('2025-01-01')

    const escalaExistente = await prisma.escalaSalarial.findFirst({
      where: { categoriaId: categoria.id, vigenciaDesde },
    })

    if (!escalaExistente) {
      await prisma.escalaSalarial.create({
        data: {
          categoriaId: categoria.id,
          vigenciaDesde,
          vigenciaHasta: null,
          salarioBasico: ESCALAS_2025[cat.codigo],
        },
      })
    }

    console.log(`✅ Categoría ${cat.codigo} — ${cat.nombre}: $${ESCALAS_2025[cat.codigo].toLocaleString('es-AR')}`)
  }

  // Feriados nacionales 2025 y 2026
  let feriadosCargados = 0
  for (const f of [...FERIADOS_NACIONALES_2025, ...FERIADOS_NACIONALES_2026]) {
    const fecha = new Date(f.fecha)
    const existe = await prisma.feriado.findUnique({ where: { fecha } })
    if (!existe) {
      await prisma.feriado.create({ data: { fecha, nombre: f.nombre, tipo: TipoFeriado.NACIONAL } })
      feriadosCargados++
    }
  }
  console.log(`✅ Feriados nacionales cargados: ${feriadosCargados} nuevos (2025 + 2026)`)

  // ── ConvenioVersion inicial (CCT 410/05 — placeholder, confirmar con RRHH) ──
  const convenioExistente = await prisma.convenioVersion.findFirst({
    where: { vigenciaDesde: new Date('2025-01-01') },
  })
  if (!convenioExistente) {
    await prisma.convenioVersion.create({
      data: {
        vigenciaDesde: new Date('2025-01-01'),
        divisor: 200,
        porcentajePresentismo: 8.33,
        basePresentismo: BasePresentismo.BASICO,
        cuotaSindical: 2.5,
        cuotaSolidaria: 0,
        tramosAntiguedad: [
          { aniosDesde: 1, aniosHasta: 5,  porcentaje: 1.0 },
          { aniosDesde: 5, aniosHasta: 10, porcentaje: 1.5 },
          { aniosDesde: 10, aniosHasta: 20, porcentaje: 2.0 },
          { aniosDesde: 20, aniosHasta: null, porcentaje: 3.0 },
        ],
        notas: 'Valores de ejemplo — confirmar % exactos con RRHH (CCT 410/05 SUETRA)',
      },
    })
    console.log('✅ ConvenioVersion inicial cargada (2025-01-01) — PLACEHOLDER')
  }

  // ── ParametroPrevisional inicial (alícuotas AFIP vigentes 2026) ────────────
  const paramExistente = await prisma.parametroPrevisional.findFirst({
    where: { vigenciaDesde: new Date('2026-01-01') },
  })
  if (!paramExistente) {
    await prisma.parametroPrevisional.create({
      data: {
        vigenciaDesde: new Date('2026-01-01'),
        jubilacionEmpleado: 11,
        inssjpEmpleado: 3,
        obraSocialEmpleado: 3,
        jubilacionPatronal: 16,
        asignacionesFamiliares: 4.44,
        fondoDesempleo: 0.89,
        inssjpPatronal: 1.5,
        obraSocialPatronal: 6,
        topeMaximoImponible: null,
        notas: 'Alícuotas AFIP vigentes desde enero 2026 — actualizar con cada resolución',
      },
    })
    console.log('✅ ParametroPrevisional 2026 cargado')
  }

  console.log('\n📌 Datos de ejemplo cargados. Reemplazar escalas con valores reales del CCT 410/05.')
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
