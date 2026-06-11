import { Controller, Get, Param, Query, Res, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger'
import type { Response } from 'express'
import { AuthGuard } from '../auth/auth.guard.js'
import { ReportesService } from './reportes.service.js'

@ApiTags('reportes')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('reportes')
export class ReportesController {
  constructor(private readonly reportes: ReportesService) {}

  @Get('costo-laboral/:periodoId')
  @ApiOperation({ summary: 'Costo laboral detallado del período (por categoría y concepto)' })
  costoLaboral(@Param('periodoId') periodoId: string) {
    return this.reportes.costoLaboral(periodoId)
  }

  @Get('comparativo')
  @ApiOperation({ summary: 'Comparativo mes a mes (todos los períodos o filtrado por año)' })
  @ApiQuery({ name: 'anio', required: false, type: Number })
  comparativo(@Query('anio') anio?: string) {
    return this.reportes.comparativo(anio ? Number(anio) : undefined)
  }

  @Get('obra-social/:periodoId')
  @ApiOperation({ summary: 'Resumen de aportes por obra social del período' })
  obraSocial(@Param('periodoId') periodoId: string) {
    return this.reportes.obraSocial(periodoId)
  }

  @Get('excel/:periodoId')
  @ApiOperation({ summary: 'Exportar liquidación completa a Excel (.xlsx)' })
  async excel(@Param('periodoId') periodoId: string, @Res() res: Response) {
    const { buffer, nombre } = await this.reportes.generarExcel(periodoId)
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`)
    res.setHeader('Content-Length', buffer.length)
    res.end(buffer)
  }
}
