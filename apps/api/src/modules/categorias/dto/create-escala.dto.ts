import { ApiProperty } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsDateString, IsNumber, IsOptional, Min } from 'class-validator'

export class CreateEscalaDto {
  @ApiProperty({ example: '2025-01-01' })
  @IsDateString()
  vigenciaDesde: string

  @ApiProperty({ required: false, example: '2025-12-31' })
  @IsOptional()
  @IsDateString()
  vigenciaHasta?: string

  @ApiProperty({ example: 950000.00 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  salarioBasico: number
}
