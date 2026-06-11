import { ApiProperty } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsArray, ValidateNested } from 'class-validator'
import { CreateFeriadoDto } from './create-feriado.dto.js'

export class CreateFeriadosBulkDto {
  @ApiProperty({ type: [CreateFeriadoDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateFeriadoDto)
  feriados: CreateFeriadoDto[]
}
