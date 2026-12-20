import { api } from '@/boot/axios'
import type { components, paths } from './schema'
import type { AthleteImportPayload } from '@/utils/athleteImport'

type AthleteSearchQuery = NonNullable<paths['/api/athletes/']['get']['parameters']['query']>
type CreateAthlete = Pick<
  components['schemas']['Athlete'],
  'first_name' | 'last_name' | 'organization' | 'gender'
>

export type Athlete = components['schemas']['AthleteLimited']
export type AthleteResult = components['schemas']['ResultLimited']
export type AthleteInformation = components['schemas']['AthleteInformation']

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

/** Searches athletes using the backend filters used by result imports. */
export async function searchResultImportAthletes(query: AthleteSearchQuery) {
  const { data } = await api.get<components['schemas']['PaginatedAthleteLimitedList']>(
    'athletes/',
    { params: { ...query, limit: 100 } },
  )
  return data.results
}

export async function createExternalAthlete(athlete: CreateAthlete) {
  const { data } = await api.post<Athlete>('athletes/', athlete)
  return data
}

/** Creates an athlete with the full staff-editable field set. */
export async function createAthlete(athlete: AthleteImportPayload) {
  const { data } = await api.post<Athlete>('athletes/', athlete)
  return data
}

/** Replaces an existing athlete; the API requires the full field set. */
export async function updateAthlete(id: number, athlete: AthleteImportPayload) {
  const { data } = await api.put<Athlete>(`athletes/${id}/`, athlete)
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
