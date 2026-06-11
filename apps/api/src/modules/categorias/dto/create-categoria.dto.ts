import { ApiProperty } from '@nestjs/swagger'
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator'

export class CreateCategoriaDto {
  @ApiProperty({ example: '01' })
  @IsString()
  @MinLength(1)
  @MaxLength(10)
  codigo: string

  @ApiProperty({ example: 'Operario General' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  nombre: string

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  descripcion?: string

  @ApiProperty({ required: false, default: true })
  @IsOptional()
  @IsBoolean()
  activa?: boolean
}
