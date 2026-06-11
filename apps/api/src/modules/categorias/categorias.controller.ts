import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common'
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger'
import { AuthGuard } from '../auth/auth.guard.js'
import { RolesGuard } from '../auth/roles.guard.js'
import { Roles } from '../auth/roles.decorator.js'
import { CategoriasService } from './categorias.service.js'
import { CreateCategoriaDto } from './dto/create-categoria.dto.js'
import { UpdateCategoriaDto } from './dto/update-categoria.dto.js'
import { CreateEscalaDto } from './dto/create-escala.dto.js'

@ApiTags('categorias')
@ApiCookieAuth('session')
@UseGuards(AuthGuard, RolesGuard)
@Controller('categorias')
export class CategoriasController {
  constructor(private readonly service: CategoriasService) {}

  @Get()
  findAll() {
    return this.service.findAll()
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id)
  }

  @Post()
  @Roles('ADMIN', 'RRHH')
  create(@Body() dto: CreateCategoriaDto) {
    return this.service.create(dto)
  }

  @Patch(':id')
  @Roles('ADMIN', 'RRHH')
  update(@Param('id') id: string, @Body() dto: UpdateCategoriaDto) {
    return this.service.update(id, dto)
  }

  @Delete(':id')
  @Roles('ADMIN', 'RRHH')
  remove(@Param('id') id: string) {
    return this.service.remove(id)
  }

  // ── Escalas ──────────────────────────────────────────────────────────────────

  @Get(':id/escalas')
  getEscalas(@Param('id') id: string) {
    return this.service.getEscalas(id)
  }

  @Post(':id/escalas')
  @Roles('ADMIN', 'RRHH')
  addEscala(@Param('id') id: string, @Body() dto: CreateEscalaDto) {
    return this.service.addEscala(id, dto)
  }

  @Delete(':id/escalas/:escalaId')
  @Roles('ADMIN', 'RRHH')
  removeEscala(@Param('id') id: string, @Param('escalaId') escalaId: string) {
    return this.service.removeEscala(id, escalaId)
  }
}
