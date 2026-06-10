import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import type { Request } from 'express'

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<Request>()
    const token = req.cookies?.['access_token'] as string | undefined

    if (!token) throw new UnauthorizedException('No autenticado')

    try {
      const payload = this.jwt.verify(token) as { sub: string; email: string; rol: string }
      ;(req as any).user = payload
      return true
    } catch {
      throw new UnauthorizedException('Token inválido o expirado')
    }
  }
}
