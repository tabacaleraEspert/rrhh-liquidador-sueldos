import { Injectable, Logger } from '@nestjs/common'
import axios, { AxiosInstance } from 'axios'
import type { HumandUser, HumandUsersResponse, HumandTimeOffRequest, HumandTimeTrackingEntry } from './humand.types.js'

@Injectable()
export class HumandService {
  private readonly logger = new Logger(HumandService.name)
  private readonly client: AxiosInstance

  constructor() {
    this.client = axios.create({
      baseURL: process.env.HUMAND_API_URL,
      headers: {
        Authorization: `Basic ${process.env.HUMAND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      timeout: 45_000,
    })
  }

  async getAllUsers(): Promise<HumandUser[]> {
    const users: HumandUser[] = []
    let page = 1
    let hasNext = true

    while (hasNext) {
      const { data } = await this.client.get<any>('/users', {
        params: { page, limit: 50 },
      })

      // Soportar distintas estructuras posibles de la API
      const items: HumandUser[] = Array.isArray(data) ? data
        : Array.isArray(data?.data) ? data.data
        : Array.isArray(data?.users) ? data.users
        : Array.isArray(data?.results) ? data.results
        : []

      users.push(...items)

      // Detectar paginación en cualquier formato
      const pagination = data?.pagination ?? data?.meta ?? {}
      hasNext = pagination?.hasNext ?? pagination?.has_next ?? (items.length === 50)

      // Evitar loop infinito si no hay paginación clara
      if (items.length < 50) hasNext = false
      page++
    }

    this.logger.log(`Humand: ${users.length} usuarios obtenidos`)
    return users
  }

  async getTimeOffRequests(params?: {
    fromDate?: string
    toDate?: string
    states?: string
    policyTypeIds?: string
  }): Promise<HumandTimeOffRequest[]> {
    const { data } = await this.client.get<{ items: HumandTimeOffRequest[]; count: number }>(
      '/time-off/requests',
      { params: { ...params, limit: 200 } },
    )
    return data.items ?? []
  }

  async getTimeTrackingEntries(params: {
    employeeId: string   // DNI del empleado
    startDate: string
    endDate: string
  }): Promise<HumandTimeTrackingEntry[]> {
    const all: HumandTimeTrackingEntry[] = []
    let page = 1
    let totalPages = 1

    do {
      const { data } = await this.client.get<{
        count: number
        items: HumandTimeTrackingEntry[]
        totalPages: number
      }>('/time-tracking/entries', { params: { ...params, page, limit: 50 } })

      all.push(...(data.items ?? []))
      totalPages = data.totalPages ?? 1
      page++
    } while (page <= totalPages)

    return all
  }
}
