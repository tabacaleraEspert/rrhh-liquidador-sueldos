import { ApiProperty } from '@nestjs/swagger'
import { IsDateString, IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator'

export enum TipoPeriodoDto {
  MENSUAL = 'MENSUAL',
  SAC_JUNIO = 'SAC_JUNIO',
  SAC_DICIEMBRE = 'SAC_DICIEMBRE',
}

export class CreatePeriodoDto {
  @ApiProperty({ example: 2026 })
  @IsInt()
  @Min(2020)
  @Max(2099)
  anio: number

  @ApiProperty({ example: 6, description: '1–12' })
  @IsInt()
  @Min(1)
  @Max(12)
  mes: number

  @ApiProperty({ example: '2026-05-26' })
  @IsDateString()
  fechaDesde: string

  @ApiProperty({ example: '2026-06-25' })
  @IsDateString()
  fechaHasta: string

  @ApiProperty({ enum: TipoPeriodoDto, required: false })
  @IsOptional()
  @IsEnum(TipoPeriodoDto)
  tipo?: TipoPeriodoDto
}
