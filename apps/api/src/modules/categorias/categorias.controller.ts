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
import { CategoriasService } from './categorias.service.js'
import { CreateCategoriaDto } from './dto/create-categoria.dto.js'
import { UpdateCategoriaDto } from './dto/update-categoria.dto.js'
import { CreateEscalaDto } from './dto/create-escala.dto.js'

@ApiTags('categorias')
@ApiCookieAuth('session')
@UseGuards(AuthGuard)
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
  create(@Body() dto: CreateCategoriaDto) {
    return this.service.create(dto)
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateCategoriaDto) {
    return this.service.update(id, dto)
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id)
  }

  // ── Escalas ──────────────────────────────────────────────────────────────────

  @Get(':id/escalas')
  getEscalas(@Param('id') id: string) {
    return this.service.getEscalas(id)
  }

  @Post(':id/escalas')
  addEscala(@Param('id') id: string, @Body() dto: CreateEscalaDto) {
    return this.service.addEscala(id, dto)
  }

  @Delete(':id/escalas/:escalaId')
  removeEscala(@Param('id') id: string, @Param('escalaId') escalaId: string) {
    return this.service.removeEscala(id, escalaId)
  }
}
