export type RolUsuario = 'ADMIN' | 'RRHH' | 'CONSULTA'
export type EstadoPeriodo = 'BORRADOR' | 'EN_PROCESO' | 'CERRADO' | 'EXPORTADO'
export type EstadoLiquidacion = 'BORRADOR' | 'CALCULADO' | 'CERRADO'
export type TipoConcepto = 'HABER' | 'DEDUCCION' | 'INFORMATIVO'

export interface EmpleadoDto {
  id: string
  legajo: string
  nombre: string
  apellido: string
  dni: string
  cuil?: string
  email?: string
  fechaIngreso: string
  fechaEgreso?: string
  activo: boolean
  sector?: string
  cargo?: string
  turno?: string
  obraSocial?: string
  humandId?: string
  humandSyncedAt?: string
  categoria?: { id: string; codigo: string; nombre: string }
}
