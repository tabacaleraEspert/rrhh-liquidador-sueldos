import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module.js'
import { FeriadosController } from './feriados.controller.js'
import { FeriadosService } from './feriados.service.js'

@Module({
  imports: [AuthModule],
  controllers: [FeriadosController],
  providers: [FeriadosService],
  exports: [FeriadosService],
})
export class FeriadosModule {}
