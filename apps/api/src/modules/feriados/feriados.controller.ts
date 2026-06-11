import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiCookieAuth, ApiQuery, ApiTags } from '@nestjs/swagger'
import { AuthGuard } from '../auth/auth.guard.js'
import { FeriadosService } from './feriados.service.js'
import { CreateFeriadoDto } from './dto/create-feriado.dto.js'
import { CreateFeriadosBulkDto } from './dto/create-feriados-bulk.dto.js'

@ApiTags('feriados')
@ApiCookieAuth('session')
@UseGuards(AuthGuard)
@Controller('feriados')
export class FeriadosController {
  constructor(private readonly service: FeriadosService) {}

  @Get()
  @ApiQuery({ name: 'anio', required: false, type: Number })
  findByAnio(@Query('anio') anio?: string) {
    const year = anio ? parseInt(anio) : new Date().getFullYear()
    return this.service.findByAnio(year)
  }

  @Get('anios')
  getAniosDisponibles() {
    return this.service.getAniosDisponibles()
  }

  @Post()
  create(@Body() dto: CreateFeriadoDto) {
    return this.service.create(dto)
  }

  @Post('bulk')
  createBulk(@Body() dto: CreateFeriadosBulkDto) {
    return this.service.createBulk(dto.feriados)
  }

  @Post('seed/:anio')
  seedAnio(@Param('anio', ParseIntPipe) anio: number) {
    return this.service.seedAnio(anio)
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id)
  }
}
