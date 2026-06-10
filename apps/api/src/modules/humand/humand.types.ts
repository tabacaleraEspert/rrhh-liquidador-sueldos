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
  id: string
  userId: number
  type: string
  status: string
  startDate: string
  endDate: string
  days: number
}

export interface HumandTimeTrackingEntry {
  id: string
  userId: number
  date: string
  checkIn?: string
  checkOut?: string
  totalMinutes?: number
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
