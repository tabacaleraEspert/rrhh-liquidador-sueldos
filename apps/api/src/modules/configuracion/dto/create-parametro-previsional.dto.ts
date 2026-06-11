import { ApiProperty } from '@nestjs/swagger'
import { IsDateString, IsNumber, IsOptional, IsString, Min } from 'class-validator'

export class CreateParametroPrevisionalDto {
  @ApiProperty({ example: '2026-01-01' })
  @IsDateString()
  vigenciaDesde: string

  @ApiProperty({ example: 11, description: 'Jubilación empleado %' })
  @IsNumber()
  @Min(0)
  jubilacionEmpleado: number

  @ApiProperty({ example: 3, description: 'INSSJP/PAMI empleado %' })
  @IsNumber()
  @Min(0)
  inssjpEmpleado: number

  @ApiProperty({ example: 3, description: 'Obra social empleado %' })
  @IsNumber()
  @Min(0)
  obraSocialEmpleado: number

  @ApiProperty({ example: 16, description: 'Jubilación patronal %' })
  @IsNumber()
  @Min(0)
  jubilacionPatronal: number

  @ApiProperty({ example: 4.44, description: 'Asignaciones familiares patronal %' })
  @IsNumber()
  @Min(0)
  asignacionesFamiliares: number

  @ApiProperty({ example: 0.89, description: 'Fondo Nacional de Empleo %' })
  @IsNumber()
  @Min(0)
  fondoDesempleo: number

  @ApiProperty({ example: 1.5, description: 'INSSJP/PAMI patronal %' })
  @IsNumber()
  @Min(0)
  inssjpPatronal: number

  @ApiProperty({ example: 6, description: 'Obra social patronal %' })
  @IsNumber()
  @Min(0)
  obraSocialPatronal: number

  @ApiProperty({ required: false, description: 'Tope máximo remuneración imponible' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  topeMaximoImponible?: number

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  notas?: string
}
