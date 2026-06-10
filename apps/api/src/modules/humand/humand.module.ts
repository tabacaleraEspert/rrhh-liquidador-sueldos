import { Module } from '@nestjs/common'
import { HumandService } from './humand.service.js'

@Module({
  providers: [HumandService],
  exports: [HumandService],
})
export class HumandModule {}
