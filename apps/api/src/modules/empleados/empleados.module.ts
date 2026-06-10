import { Module } from '@nestjs/common'
import { EmpleadosController } from './empleados.controller.js'
import { EmpleadosService } from './empleados.service.js'
import { HumandModule } from '../humand/humand.module.js'
import { AuthModule } from '../auth/auth.module.js'

@Module({
  imports: [HumandModule, AuthModule],
  controllers: [EmpleadosController],
  providers: [EmpleadosService],
  exports: [EmpleadosService],
})
export class EmpleadosModule {}
