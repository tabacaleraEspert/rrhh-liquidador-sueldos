import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common'
import { ApiCookieAuth, ApiQuery, ApiTags } from '@nestjs/swagger'
import { EmpleadosService } from './empleados.service.js'
import { AuthGuard } from '../auth/auth.guard.js'

@ApiTags('empleados')
@ApiCookieAuth('session')
@UseGuards(AuthGuard)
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

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id)
  }

  @Post('sync')
  syncFromHumand() {
    return this.service.syncFromHumand()
  }
}
