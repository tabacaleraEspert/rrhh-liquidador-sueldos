import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common'
import { ApiCookieAuth, ApiQuery, ApiTags } from '@nestjs/swagger'
import { EmpleadosService } from './empleados.service.js'
import { AuthGuard } from '../auth/auth.guard.js'
import { RolesGuard } from '../auth/roles.guard.js'
import { Roles } from '../auth/roles.decorator.js'
import { UpdateEmpleadoDto } from './dto/update-empleado.dto.js'

@ApiTags('empleados')
@ApiCookieAuth('session')
@UseGuards(AuthGuard, RolesGuard)
@Controller('empleados')
export class EmpleadosController {
  constructor(private readonly service: EmpleadosService) {}

  @Get()
  @ApiQuery({ name: 'activo', required: false, type: Boolean })
  @ApiQuery({ name: 'sector', required: false })
  @ApiQuery({ name: 'search', required: false })
  findAll(
    @Query('activo') activo?: string,
    @Query('sector') sector?: string,
    @Query('search') search?: string,
  ) {
    return this.service.findAll({
      activo: activo !== undefined ? activo === 'true' : undefined,
      sector,
      search,
    })
  }

  @Get('sectores')
  getSectores() {
    return this.service.getSectores()
  }

  @Get(':id/novedades')
  @ApiQuery({ name: 'periodoId', required: false })
  getNovedades(@Param('id') id: string, @Query('periodoId') periodoId?: string) {
    return this.service.getNovedades(id, periodoId)
  }

  @Get(':id/asistencia')
  @ApiQuery({ name: 'periodoId', required: false })
  getAsistencia(@Param('id') id: string, @Query('periodoId') periodoId?: string) {
    return this.service.getAsistencia(id, periodoId)
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id)
  }

  @Patch(':id')
  @Roles('ADMIN', 'RRHH')
  update(@Param('id') id: string, @Body() dto: UpdateEmpleadoDto) {
    return this.service.update(id, dto)
  }

  @Post('sync')
  @Roles('ADMIN', 'RRHH')
  syncFromHumand() {
    return this.service.syncFromHumand()
  }
}
