export interface HumandField {
  id: number
  name: string
  value: string | null
}

export interface HumandSegmentation {
  group: string
  item: string
}

export interface HumandUser {
  id: number
  employeeInternalId: string  // Legajo interno
  email: string | null
  firstName: string
  lastName: string
  nickname?: string | null
  hiringDate?: string
  terminationDate?: string
  birthdate?: string | null
  phoneNumber?: string | null
  profileImage?: string | null
  position?: string           // Cargo
  department?: string
  status: 'ACTIVE' | 'INACTIVE'
  segmentations?: HumandSegmentation[]
  fields?: HumandField[]      // DNI, CUIL-code, y otros datos custom
}

export interface HumandUsersResponse {
  data: HumandUser[]
  pagination: {
    page: number
    limit: number
    total: number
    hasNext: boolean
  }
}

export interface HumandTimeOffRequest {
  id: number
  creator: {
    employeeInternalId: string  // DNI del empleado
    firstName: string
    lastName: string
  }
  policyType: {
    id: number
    name: string
  }
  from: { date: string }
  to: { date: string }
  amountRequested: number
  state: string
}

export interface HumandTimeTrackingEntry {
  id: number
  employeeId: string       // DNI (employeeInternalId)
  userId?: number
  referenceDate: string    // Fecha del turno (YYYY-MM-DD), igual para START y END aunque el END sea al día siguiente
  time: string             // Timestamp UTC del fichaje
  type: 'START' | 'END'
  source?: string
  site?: { id: number; name: string } | null
  comment?: string | null
}

// Helpers para extraer campos del array fields[]
export function getField(user: HumandUser, name: string): string | null {
  return user.fields?.find((f) => f.name?.toLowerCase() === name.toLowerCase())?.value ?? null
}

export function getSegmentation(user: HumandUser, group: string): string | null {
  return (
    user.segmentations?.find((s) => s.group?.trim().toLowerCase() === group.toLowerCase())?.item?.trim() ?? null
  )
}
