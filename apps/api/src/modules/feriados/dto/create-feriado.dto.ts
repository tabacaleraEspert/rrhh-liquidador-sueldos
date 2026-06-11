import { ApiProperty } from '@nestjs/swagger'
import { IsDateString, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator'

export enum TipoFeriadoDto {
  NACIONAL = 'NACIONAL',
  PROVINCIAL = 'PROVINCIAL',
  NO_LABORABLE = 'NO_LABORABLE',
}

export class CreateFeriadoDto {
  @ApiProperty({ example: '2026-01-01' })
  @IsDateString()
  fecha: string

  @ApiProperty({ example: 'Año Nuevo' })
  @IsString()
  @MaxLength(100)
  nombre: string

  @ApiProperty({ enum: TipoFeriadoDto, required: false, default: TipoFeriadoDto.NACIONAL })
  @IsOptional()
  @IsEnum(TipoFeriadoDto)
  tipo?: TipoFeriadoDto
}
