import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { ConfiguracionService } from './configuracion.service.js'
import { ConfiguracionController } from './configuracion.controller.js'

@Module({
  imports: [AuthModule],
  controllers: [ConfiguracionController],
  providers: [ConfiguracionService],
  exports: [ConfiguracionService],
})
export class ConfiguracionModule {}
