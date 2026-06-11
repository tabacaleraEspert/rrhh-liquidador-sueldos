import { SetMetadata } from '@nestjs/common'

export type Rol = 'ADMIN' | 'RRHH' | 'CONSULTA'

export const ROLES_KEY = 'roles'
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_KEY, roles)
