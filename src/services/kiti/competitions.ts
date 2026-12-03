import { api } from '@/boot/axios'
import type { components, paths } from './schema'

type CompetitionQuery = NonNullable<paths['/api/competitions/']['get']['parameters']['query']>
type CompetitionList = components['schemas']['PaginatedCompetitionList']
export type CompetitionCreate = Omit<
  paths['/api/competitions/']['post']['requestBody']['content']['application/json'],
  | 'id'
  | 'organization_info'
  | 'event_info'
  | 'type_info'
  | 'level_info'
  | 'permissions'
  | 'has_results'
>
type CompetitionStatusField = 'locked' | 'approved' | 'public' | 'trial'
export type CompetitionStatusPatch = Pick<
  components['schemas']['PatchedCompetition'],
  CompetitionStatusField
>
export type CompetitionDetailsPatch = Pick<
  components['schemas']['PatchedCompetition'],
  | 'name'
  | 'description'
  | 'date_start'
  | 'date_end'
  | 'location'
  | 'organization'
  | 'type'
  | 'level'
>

// Django retains competitions after an associated event or organization is deleted.
type CompetitionDetail = Omit<
  components['schemas']['Competition'],
  'event' | 'event_info' | 'organization' | 'organization_info'
> & {
  event: number | null
  event_info?: components['schemas']['EventLimited'] | null
  organization: number | null
  organization_info?: components['schemas']['Organization'] | null
}

export async function getCompetitions(query: CompetitionQuery) {
  const { level, sport, type, ...otherParams } = query
  const params = {
    ...otherParams,
    ...(level?.length ? { level: level.join(',') } : {}),
    ...(sport?.length ? { sport: sport.join(',') } : {}),
    ...(type?.length ? { type: type.join(',') } : {}),
  }
  const { data } = await api.get<CompetitionList>('competitions/', { params })
  return data
}

export async function getAllReferenceItems<T>(
  endpoint: string,
  params: Record<string, string | number | boolean> = {},
): Promise<T[]> {
  const limit = 500
  const { data: firstPage } = await api.get<{ count: number; results: T[] }>(endpoint, {
    params: { ...params, limit, offset: 0 },
  })
  if (firstPage.results.length === 0 && firstPage.count > 0) {
    throw new Error(`Incomplete pagination for ${endpoint}`)
  }
  const pageSize = firstPage.results.length
  const pageCount = pageSize ? Math.ceil(firstPage.count / pageSize) : 0
  const offsets = Array.from(
    { length: Math.max(pageCount - 1, 0) },
    (_, index) => (index + 1) * pageSize,
  )
  const pages = await Promise.all(
    offsets.map(async (offset) => {
      const { data } = await api.get<{ count: number; results: T[] }>(endpoint, {
        params: { ...params, limit, offset },
      })
      return data.results
    }),
  )
  const items = [...firstPage.results, ...pages.flat()]
  if (items.length < firstPage.count) throw new Error(`Incomplete pagination for ${endpoint}`)
  return items
}

/** Fetches all levels using the backend's limit-offset pagination. */
export function getCompetitionLevels() {
  return getAllReferenceItems<components['schemas']['CompetitionLevel']>('competitionlevels/')
}

export function getSports() {
  return getAllReferenceItems<components['schemas']['Sport']>('sports/')
}

export function getCompetitionTypes(sport?: number) {
  return getAllReferenceItems<components['schemas']['CompetitionType']>(
    'competitiontypes/',
    sport === undefined ? {} : { sport },
  )
}

export function getCompetitionResultTypes(competitionType: number) {
  return getAllReferenceItems<components['schemas']['CompetitionResultType']>(
    'competitionresulttypes/',
    { competition_type: competitionType },
  )
}

export function getCompetitionLayout(type: number) {
  return getAllReferenceItems<components['schemas']['CompetitionLayout']>('competitionlayouts/', {
    type,
  })
}
export async function getCompetition(id: number) {
  const { data } = await api.get<CompetitionDetail>(`competitions/${id}/`)
  return data
}

export async function createCompetition(competition: CompetitionCreate) {
  const { data } = await api.post<CompetitionDetail>('competitions/', competition)
  return data
}

export async function patchCompetitionDetails(id: number, patch: CompetitionDetailsPatch) {
  const { data } = await api.patch<CompetitionDetail>(`competitions/${id}/`, patch)
  return data
}

export async function patchCompetitionStatus(id: number, patch: CompetitionStatusPatch) {
  const { data } = await api.patch<CompetitionDetail>(`competitions/${id}/`, patch)
  return data
}
