import { ApiProperty } from '@nestjs/swagger'
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator'
import { Type } from 'class-transformer'

export class TramoAntiguedadDto {
  @IsInt()
  @Min(0)
  aniosDesde: number

  @IsOptional()
  @IsInt()
  @Min(1)
  aniosHasta?: number | null

  @IsNumber()
  @Min(0)
  porcentaje: number
}

export enum BasePresentismoEnum {
  BASICO = 'BASICO',
  BASICO_MAS_ANTIGUEDAD = 'BASICO_MAS_ANTIGUEDAD',
}

export class CreateConvenioVersionDto {
  @ApiProperty({ example: '2025-01-01' })
  @IsDateString()
  vigenciaDesde: string

  @ApiProperty({ example: 200 })
  @IsOptional()
  @IsInt()
  @Min(1)
  divisor?: number

  @ApiProperty({ example: 8.33, description: '% presentismo sobre base' })
  @IsNumber()
  @Min(0)
  porcentajePresentismo: number

  @ApiProperty({ enum: BasePresentismoEnum, required: false })
  @IsOptional()
  @IsEnum(BasePresentismoEnum)
  basePresentismo?: BasePresentismoEnum

  @ApiProperty({ example: 2.5, description: '% cuota sindical SUETRA' })
  @IsNumber()
  @Min(0)
  cuotaSindical: number

  @ApiProperty({ example: 0, required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  cuotaSolidaria?: number

  @ApiProperty({ type: [TramoAntiguedadDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TramoAntiguedadDto)
  tramosAntiguedad: TramoAntiguedadDto[]

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  notas?: string
}
