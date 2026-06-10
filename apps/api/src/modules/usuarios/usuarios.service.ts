import { Injectable } from '@nestjs/common'
import bcrypt from 'bcrypt'
import { PrismaService } from '../prisma/prisma.service.js'
import type { RolUsuario } from '@prisma/client'

@Injectable()
export class UsuariosService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.usuario.findMany({
      select: { id: true, email: true, nombre: true, rol: true, activo: true, createdAt: true },
      orderBy: { nombre: 'asc' },
    })
  }

  async create(data: { email: string; nombre: string; password: string; rol?: RolUsuario }) {
    const passwordHash = await bcrypt.hash(data.password, 10)
    return this.prisma.usuario.create({
      data: { email: data.email, nombre: data.nombre, passwordHash, rol: data.rol ?? 'CONSULTA' },
      select: { id: true, email: true, nombre: true, rol: true },
    })
  }

  async toggleActivo(id: string) {
    const user = await this.prisma.usuario.findUniqueOrThrow({ where: { id } })
    return this.prisma.usuario.update({
      where: { id },
      data: { activo: !user.activo },
      select: { id: true, activo: true },
    })
  }
}
