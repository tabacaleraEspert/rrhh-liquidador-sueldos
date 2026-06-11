import { ApiProperty } from '@nestjs/swagger'
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  Min,
} from 'class-validator'

export class UpdateEmpleadoDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  categoriaId?: string

  @ApiProperty({ required: false, example: '20-36111222-7' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{2}-?\d{7,8}-?\d$/, { message: 'CUIL inválido (ej: 20-36111222-7)' })
  cuil?: string

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  obraSocial?: string

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  nroAfiliado?: string

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  cargo?: string

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  turno?: string

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  sector?: string

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  fechaIngreso?: string

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  fechaEgreso?: string | null

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  activo?: boolean

  @ApiProperty({ required: false, example: '1990-05-15' })
  @IsOptional()
  @IsDateString()
  fechaNacimiento?: string | null

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  telefono?: string | null

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUrl()
  foto?: string | null

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  jerarquia?: string | null

  @ApiProperty({ required: false, example: 14 })
  @IsOptional()
  @IsInt()
  @Min(0)
  diasVacaciones?: number | null
}
