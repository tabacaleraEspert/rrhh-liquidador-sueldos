import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { ScheduleModule } from '@nestjs/schedule'
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler'
import { PrismaModule } from './modules/prisma/prisma.module.js'
import { AuthModule } from './modules/auth/auth.module.js'
import { UsuariosModule } from './modules/usuarios/usuarios.module.js'
import { HumandModule } from './modules/humand/humand.module.js'
import { EmpleadosModule } from './modules/empleados/empleados.module.js'
import { HealthModule } from './modules/health/health.module.js'
import { CategoriasModule } from './modules/categorias/categorias.module.js'
import { FeriadosModule } from './modules/feriados/feriados.module.js'
import { ConfiguracionModule } from './modules/configuracion/configuracion.module.js'
import { LiquidacionesModule } from './modules/liquidaciones/liquidaciones.module.js'
import { ReportesModule } from './modules/reportes/reportes.module.js'

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([
      { name: 'global', ttl: 60000, limit: 100 },
      { name: 'login', ttl: 60000, limit: 10 },
    ]),
    PrismaModule,
    AuthModule,
    UsuariosModule,
    HumandModule,
    EmpleadosModule,
    CategoriasModule,
    FeriadosModule,
    ConfiguracionModule,
    LiquidacionesModule,
    ReportesModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
