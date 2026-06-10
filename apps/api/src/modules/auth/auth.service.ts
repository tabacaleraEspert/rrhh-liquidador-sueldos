import { Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import bcrypt from 'bcrypt'
import { PrismaService } from '../prisma/prisma.service.js'

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.prisma.usuario.findUnique({ where: { email } })
    if (!user || !user.activo) throw new UnauthorizedException('Credenciales inválidas')

    const valid = await bcrypt.compare(password, user.passwordHash)
    if (!valid) throw new UnauthorizedException('Credenciales inválidas')

    const token = this.jwt.sign({ sub: user.id, email: user.email, rol: user.rol })
    return { token, user: { id: user.id, email: user.email, nombre: user.nombre, rol: user.rol } }
  }

  async me(userId: string) {
    return this.prisma.usuario.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, email: true, nombre: true, rol: true },
    })
  }
}
