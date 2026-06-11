import { ApiProperty } from '@nestjs/swagger'
import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator'

export enum TipoNovedadDto {
  HORA_EXTRA_50 = 'HORA_EXTRA_50',
  HORA_EXTRA_100 = 'HORA_EXTRA_100',
  ADELANTO = 'ADELANTO',
  EMBARGO = 'EMBARGO',
  SUSPENSION = 'SUSPENSION',
  AUSENCIA_INJUSTIFICADA = 'AUSENCIA_INJUSTIFICADA',
  VACACIONES = 'VACACIONES',
  LICENCIA_MEDICA = 'LICENCIA_MEDICA',
  LICENCIA_ESPECIAL = 'LICENCIA_ESPECIAL',
  OTRO = 'OTRO',
}

export class CreateNovedadDto {
  @ApiProperty()
  @IsString()
  empleadoId: string

  @ApiProperty({ enum: TipoNovedadDto })
  @IsEnum(TipoNovedadDto)
  tipo: TipoNovedadDto

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  descripcion?: string

  @ApiProperty({ required: false, description: 'Horas (HE) o días (ausencias/vacaciones)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  cantidad?: number

  @ApiProperty({ required: false, description: 'Importe fijo (adelantos, embargos)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  importe?: number
}

export class UpdateNovedadDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  descripcion?: string

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  cantidad?: number

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  importe?: number
}
