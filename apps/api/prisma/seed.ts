import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcrypt'

const prisma = new PrismaClient()

async function main() {
  const passwordHash = await bcrypt.hash('Admin1234!', 10)

  const admin = await prisma.usuario.upsert({
    where: { email: 'admin@espert.test' },
    update: {},
    create: {
      email: 'admin@espert.test',
      nombre: 'Administrador',
      passwordHash,
      rol: 'ADMIN',
      activo: true,
    },
  })

  console.log(`✅ Usuario admin creado: ${admin.email}`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
