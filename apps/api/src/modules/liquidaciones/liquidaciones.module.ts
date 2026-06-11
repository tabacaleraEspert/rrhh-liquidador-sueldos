import { Module } from '@nestjs/common'
import { LiquidacionesController } from './liquidaciones.controller.js'
import { LiquidacionesService } from './liquidaciones.service.js'
import { NovedadesService } from './novedades.service.js'
import { CalculadorService } from './calculador.service.js'
import { RecibosService } from './recibos.service.js'
import { F931Service } from './f931.service.js'
import { LsdService } from './lsd.service.js'
import { AuthModule } from '../auth/auth.module.js'
import { HumandModule } from '../humand/humand.module.js'

@Module({
  imports: [HumandModule, AuthModule],
  controllers: [LiquidacionesController],
  providers: [LiquidacionesService, NovedadesService, CalculadorService, RecibosService, F931Service, LsdService],
  exports: [LiquidacionesService, NovedadesService, RecibosService, F931Service, LsdService],
})
export class LiquidacionesModule {}
