import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { Reflector } from '@nestjs/core'
import { AuthController } from './auth.controller.js'
import { AuthService } from './auth.service.js'
import { AuthGuard } from './auth.guard.js'
import { RolesGuard } from './roles.guard.js'

function requireJwtSecret(): string {
  const secret = process.env.JWT_SECRET
  if (!secret || secret.length < 32) {
    throw new Error(
      'JWT_SECRET debe estar definida y tener al menos 32 caracteres. ' +
      'Verificá la variable de entorno antes de iniciar la aplicación.',
    )
  }
  return secret
}

@Module({
  imports: [
    JwtModule.register({
      secret: requireJwtSecret(),
      signOptions: { expiresIn: (process.env.JWT_EXPIRATION ?? '8h') as any },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, AuthGuard, RolesGuard, Reflector],
  exports: [AuthGuard, RolesGuard, JwtModule],
})
export class AuthModule {}
