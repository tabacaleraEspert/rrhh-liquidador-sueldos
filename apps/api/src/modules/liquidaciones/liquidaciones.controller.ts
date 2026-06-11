import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger'
import type { Response } from 'express'
import { AuthGuard } from '../auth/auth.guard.js'
import { RolesGuard } from '../auth/roles.guard.js'
import { Roles } from '../auth/roles.decorator.js'
import { LiquidacionesService } from './liquidaciones.service.js'
import { NovedadesService } from './novedades.service.js'
import { RecibosService } from './recibos.service.js'
import { F931Service } from './f931.service.js'
import { LsdService } from './lsd.service.js'
import { CreatePeriodoDto } from './dto/create-periodo.dto.js'
import { CreateNovedadDto, UpdateNovedadDto } from './dto/create-novedad.dto.js'

@ApiTags('liquidaciones')
@ApiBearerAuth()
@UseGuards(AuthGuard, RolesGuard)
@Controller('periodos')
export class LiquidacionesController {
  constructor(
    private readonly liquidaciones: LiquidacionesService,
    private readonly novedades: NovedadesService,
    private readonly recibos: RecibosService,
    private readonly f931: F931Service,
    private readonly lsd: LsdService,
  ) {}

  // ── Períodos ────────────────────────────────────────────────────────────────

  @Get()
  @ApiOperation({ summary: 'Listar todos los períodos' })
  listPeriodos() {
    return this.liquidaciones.listPeriodos()
  }

  @Post()
  @Roles('ADMIN', 'RRHH')
  @ApiOperation({ summary: 'Crear un nuevo período de liquidación' })
  createPeriodo(@Body() dto: CreatePeriodoDto) {
    return this.liquidaciones.createPeriodo(dto)
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener período con sus liquidaciones' })
  getPeriodo(@Param('id') id: string) {
    return this.liquidaciones.getPeriodo(id)
  }

  @Post(':id/calcular')
  @Roles('ADMIN', 'RRHH')
  @ApiOperation({ summary: 'Calcular todas las liquidaciones del período' })
  calcularPeriodo(@Param('id') id: string) {
    return this.liquidaciones.calcularPeriodo(id)
  }

  @Post(':id/calcular/:empleadoId')
  @Roles('ADMIN', 'RRHH')
  @ApiOperation({ summary: 'Recalcular liquidación de un empleado' })
  recalcularEmpleado(@Param('id') id: string, @Param('empleadoId') empleadoId: string) {
    return this.liquidaciones.recalcularEmpleado(id, empleadoId)
  }

  @Delete(':id')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Eliminar un período en estado BORRADOR' })
  deletePeriodo(@Param('id') id: string) {
    return this.liquidaciones.deletePeriodo(id)
  }

  @Post(':id/cerrar')
  @Roles('ADMIN')
  @ApiOperation({ summary: 'Cerrar el período (inmutable)' })
  cerrarPeriodo(@Param('id') id: string) {
    return this.liquidaciones.cerrarPeriodo(id)
  }

  // ── Novedades ───────────────────────────────────────────────────────────────

  @Get(':id/novedades')
  @ApiOperation({ summary: 'Listar novedades del período' })
  listNovedades(@Param('id') id: string, @Query('empleadoId') empleadoId?: string) {
    return this.novedades.list(id, empleadoId)
  }

  @Post(':id/novedades')
  @Roles('ADMIN', 'RRHH')
  @ApiOperation({ summary: 'Agregar novedad manual al período' })
  createNovedad(@Param('id') id: string, @Body() dto: CreateNovedadDto) {
    return this.novedades.create(id, dto)
  }

  @Patch(':id/novedades/:novedadId')
  @Roles('ADMIN', 'RRHH')
  @ApiOperation({ summary: 'Editar novedad' })
  updateNovedad(
    @Param('id') id: string,
    @Param('novedadId') novedadId: string,
    @Body() dto: UpdateNovedadDto,
  ) {
    return this.novedades.update(id, novedadId, dto)
  }

  @Delete(':id/novedades/:novedadId')
  @Roles('ADMIN', 'RRHH')
  @ApiOperation({ summary: 'Eliminar novedad' })
  removeNovedad(@Param('id') id: string, @Param('novedadId') novedadId: string) {
    return this.novedades.remove(id, novedadId)
  }

  @Post(':id/novedades/sync-humand')
  @Roles('ADMIN', 'RRHH')
  @ApiOperation({ summary: 'Sincronizar novedades desde Humand (time-off requests)' })
  syncHumand(@Param('id') id: string) {
    return this.novedades.syncHumand(id)
  }

  // ── Recibos ─────────────────────────────────────────────────────────────────

  @Post(':id/recibos/generar')
  @Roles('ADMIN', 'RRHH')
  @ApiOperation({ summary: 'Generar recibos PDF para todas las liquidaciones calculadas del período' })
  generarRecibos(@Param('id') id: string) {
    return this.recibos.generarTodos(id)
  }

  @Post(':id/liquidaciones/:empleadoId/recibo')
  @ApiOperation({ summary: 'Generar recibo PDF de un empleado' })
  async generarRecibo(
    @Param('id') id: string,
    @Param('empleadoId') empleadoId: string,
    @Res() res: Response,
  ) {
    const buffer = await this.recibos.generateBuffer(id, empleadoId)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="recibo-${empleadoId}.pdf"`)
    res.setHeader('Content-Length', buffer.length)
    res.end(buffer)
  }

  @Get(':id/liquidaciones/:empleadoId/recibo')
  @ApiOperation({ summary: 'Descargar recibo PDF de un empleado (regenera si no existe)' })
  async downloadRecibo(
    @Param('id') id: string,
    @Param('empleadoId') empleadoId: string,
    @Res() res: Response,
  ) {
    const buffer = await this.recibos.generateBuffer(id, empleadoId)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `inline; filename="recibo-${empleadoId}.pdf"`)
    res.setHeader('Content-Length', buffer.length)
    res.end(buffer)
  }

  // ── F.931 ────────────────────────────────────────────────────────────────────

  @Get(':id/f931')
  @ApiOperation({ summary: 'Descargar archivo F.931 (SICOSS) del período' })
  async downloadF931(@Param('id') id: string, @Res() res: Response) {
    const { contenido, nombre } = await this.f931.generarArchivo(id)
    const buf = Buffer.from(contenido, 'utf-8')
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`)
    res.setHeader('Content-Length', buf.length)
    res.end(buf)
  }

  // ── LSD — Libro de Sueldos Digital ───────────────────────────────────────────

  @Get(':id/lsd')
  @ApiOperation({ summary: 'Descargar archivo LSD (RG 3781) del período' })
  async downloadLsd(@Param('id') id: string, @Res() res: Response) {
    const { contenido, nombre } = await this.lsd.generarArchivo(id)
    const buf = Buffer.from(contenido, 'utf-8')
    res.setHeader('Content-Type', 'text/plain; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`)
    res.setHeader('Content-Length', buf.length)
    res.end(buf)
  }

  // ── Validación de CUILes ──────────────────────────────────────────────────────

  @Get(':id/validar-cuiles')
  @ApiOperation({ summary: 'Validar dígito verificador de CUILes del período (algoritmo local)' })
  validarCuiles(@Param('id') id: string) {
    return this.lsd.validarCuilesPeriodo(id)
  }
}
