import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common'
import { ApiCookieAuth, ApiQuery, ApiTags } from '@nestjs/swagger'
import { ConfiguracionService } from './configuracion.service.js'
import { CreateConvenioVersionDto } from './dto/create-convenio-version.dto.js'
import { CreateParametroPrevisionalDto } from './dto/create-parametro-previsional.dto.js'
import { AuthGuard } from '../auth/auth.guard.js'
import { RolesGuard } from '../auth/roles.guard.js'
import { Roles } from '../auth/roles.decorator.js'

@ApiTags('configuracion')
@ApiCookieAuth('session')
@UseGuards(AuthGuard, RolesGuard)
@Controller('configuracion')
export class ConfiguracionController {
  constructor(private readonly service: ConfiguracionService) {}

  // ── Convenio CCT ──────────────────────────────────────────────────────────

  @Get('convenio')
  findAllConvenios() {
    return this.service.findAllConvenios()
  }

  @Get('convenio/vigente')
  @ApiQuery({ name: 'fecha', required: false, description: 'ISO date — por defecto hoy' })
  findConvenioVigente(@Query('fecha') fecha?: string) {
    return this.service.findConvenioVigente(fecha ? new Date(fecha) : undefined)
  }

  @Post('convenio')
  @Roles('ADMIN')
  createConvenioVersion(@Body() dto: CreateConvenioVersionDto) {
    return this.service.createConvenioVersion(dto)
  }

  @Delete('convenio/:id')
  @Roles('ADMIN')
  deleteConvenioVersion(@Param('id') id: string) {
    return this.service.deleteConvenioVersion(id)
  }

  // ── Parámetros previsionales ──────────────────────────────────────────────

  @Get('parametros-previsionales')
  findAllParametros() {
    return this.service.findAllParametros()
  }

  @Get('parametros-previsionales/vigente')
  @ApiQuery({ name: 'fecha', required: false })
  findParametroVigente(@Query('fecha') fecha?: string) {
    return this.service.findParametroVigente(fecha ? new Date(fecha) : undefined)
  }

  @Post('parametros-previsionales')
  @Roles('ADMIN')
  createParametroPrevisional(@Body() dto: CreateParametroPrevisionalDto) {
    return this.service.createParametroPrevisional(dto)
  }

  @Delete('parametros-previsionales/:id')
  @Roles('ADMIN')
  deleteParametroPrevisional(@Param('id') id: string) {
    return this.service.deleteParametroPrevisional(id)
  }
}
