import { api } from '@/boot/axios'
import type { components } from './schema'

export type Athlete = components['schemas']['AthleteLimited']
export type AthleteResult = components['schemas']['ResultLimited']

export interface AthleteQuery {
  search: string
  limit: number
  info?: 'merit' | 'licence'
  sport?: number
  page?: number
}

export interface AthletePage {
  count: number
  page: number
  limit: number
  num_page: number
  results: Athlete[]
}

/** Searches athletes by name or sport ID. The `info` filter matches currently valid merits or licences. */
export async function getAthletes(query: AthleteQuery) {
  const { data } = await api.get<AthletePage>('athletes/', { params: query })
  return data
}

export async function getAthlete(id: number) {
  const { data } = await api.get<Athlete>(`athletes/${id}/`)
  return data
}

/** The athlete filter disables pagination, so all visible results are returned. */
export async function getAthleteResults(id: number) {
  const { data } = await api.get<AthleteResult[]>('resultlist/', { params: { athlete: id } })
  return data
}
