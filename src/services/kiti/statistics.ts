import { api } from '@/boot/axios'
import { getAllReferenceItems } from './competitions'
import type { components } from './schema'

export type StatisticsLink = components['schemas']['StatisticsLink']
export type NewStatisticsLink = Pick<
  StatisticsLink,
  'group' | 'name' | 'link' | 'description' | 'highlight'
>

export function getStatisticsLinks() {
  return getAllReferenceItems<StatisticsLink>('statisticslinks/')
}

export async function createStatisticsLink(link: NewStatisticsLink) {
  const { data } = await api.post<StatisticsLink>('statisticslinks/', link)
  return data
}

export async function updateStatisticsLink(
  id: number,
  changes: Pick<
    components['schemas']['PatchedStatisticsLink'],
    'public' | 'order' | 'name' | 'group' | 'description' | 'highlight'
  >,
) {
  const { data } = await api.patch<StatisticsLink>(`statisticslinks/${id}/`, changes)
  return data
}

export async function deleteStatisticsLink(id: number) {
  await api.delete(`statisticslinks/${id}/`)
}

export interface StatisticsQuery {
  sport: number
  category?: number[]
  division?: number[]
  level?: number[]
  type?: number[]
  organization?: number[]
  start?: string
  end?: string
  limit?: number
  group_results?: number
  approved?: boolean
  trial?: boolean
  external?: boolean
  result_gte?: string
  result_lte?: string
  /** Applied only for the values in the backend's `GENDER_IN_RESULT_LIST_FILTERING` setting. */
  gender?: StatisticsGender
  page?: number
}

export type StatisticsGender = 'M' | 'W'

// Grouped results contain only the athlete and the summed result; teams have no athlete.
export type StatisticsResult = Pick<components['schemas']['ResultLimited'], 'id' | 'result'> &
  Partial<
    Omit<components['schemas']['ResultLimited'], 'id' | 'result' | 'athlete' | 'competition'>
  > & {
    athlete: components['schemas']['AthleteLimited'] | null
    competition?: components['schemas']['CompetitionLimited']
  }

export interface StatisticsPage {
  count: number
  page: number
  limit: number
  num_page: number
  results: StatisticsResult[]
}

function statisticsParams(query: StatisticsQuery) {
  const { category, division, level, type, organization, approved, trial, external, ...rest } =
    query
  return {
    ...rest,
    'fields!': 'partial',
    ...(category?.length ? { category: category.join(',') } : {}),
    ...(division?.length ? { division: division.join(',') } : {}),
    ...(level?.length ? { level: level.join(',') } : {}),
    ...(type?.length ? { type: type.join(',') } : {}),
    ...(organization?.length ? { organization: organization.join(',') } : {}),
    ...(approved ? { approved: 1 } : {}),
    ...(trial ? { trial: 1 } : {}),
    ...(external ? { external: 1 } : {}),
  }
}

/** Encodes the search in the query-string format used by legacy saved links. */
export function statisticsLinkQuery(query: StatisticsQuery) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(statisticsParams(query))) {
    if (value !== undefined) params.set(key, String(value))
  }
  params.delete('page')
  return `?${params.toString()}`
}

/** Lists ranked results; multi-value filters are sent as comma-separated identifiers. */
export async function getStatistics(query: StatisticsQuery) {
  const params = statisticsParams(query)
  const { data } = await api.get<StatisticsPage>('resultlist/', { params })
  return data
}

/** Runs a saved legacy query against the result endpoint, never against a URL from the API. */
export async function getSavedStatistics(link: string, page: number) {
  if (!link.startsWith('?')) throw new Error('Invalid saved statistics query')
  const params = new URLSearchParams(link.slice(1))
  params.set('page', String(page))
  const { data } = await api.get<StatisticsPage | StatisticsResult[]>('resultlist/', { params })
  if (Array.isArray(data)) {
    return { count: data.length, page: 1, limit: data.length || 25, num_page: 1, results: data }
  }
  return data
}

export function getCategories(sport: number) {
  return getAllReferenceItems<components['schemas']['Category']>('categories/', { sport })
}

export function getDivisions(sport: number) {
  return getAllReferenceItems<components['schemas']['Division']>('divisions/', { sport })
}

export function getStatisticsCompetitionTypes(sport: number) {
  return getAllReferenceItems<components['schemas']['CompetitionType']>('competitiontypes/', {
    sport,
  })
}

/** Lists current domestic organizations, as the legacy statistics search did. */
export function getOrganizations() {
  return getAllReferenceItems<components['schemas']['Organization']>('organizations/', {
    external: false,
    historical: false,
  })
}

export interface PohjolanMaljaRow {
  organization: { id: number; name: string; abbreviation: string }
  value: number
}

/** Staff-only organization points from SM competitions held in the given calendar year. */
export async function getPohjolanMalja(year: number) {
  const { data } = await api.get<{ results: PohjolanMaljaRow[] }>(`sal/pohjolanmalja/${year}/`)
  return data.results
}

export const rollingRankingDivisions = [
  'y',
  'n',
  'yt',
  'nt',
  'yv',
  'nv',
  'ylb',
  'nlb',
  'ytr',
  'ntr',
] as const
export const historicalRankingDivisions = ['recurve', 'compound', 'barebow'] as const
export type RollingRankingDivision = (typeof rollingRankingDivisions)[number]
export type HistoricalRankingDivision = (typeof historicalRankingDivisions)[number]
export type SjalRankingQuery =
  | { mode: 'rolling'; division: RollingRankingDivision; limit?: number }
  | { mode: 'historical'; division: HistoricalRankingDivision; year: number; limit?: number }

export interface SjalRankingRow {
  rank: number
  athlete: { id: number; first_name: string; last_name: string; organization: string }
  result: number
  competitions: number
}

/** Historical seasons whose end date differs from the usual 1 September. */
const historicalSeasonEnds: Readonly<Record<number, string>> = Object.freeze({
  2020: '2022-04-30',
  2022: '2023-10-01',
})

/** Fetches the deployed SJAL rolling or historical ranking contract. */
export async function getSjalRanking(query: SjalRankingQuery): Promise<SjalRankingRow[]> {
  const params: Record<string, string | number> = {}
  if (query.limit !== undefined) params.limit = query.limit
  if (query.mode === 'historical') {
    params.date_start = `${query.year}-10-01`
    params.date_end = historicalSeasonEnds[query.year] ?? `${query.year + 1}-09-01`
  }
  const prefix = query.mode === 'rolling' ? 'sjal/ranking/v2/' : 'sjal/ranking/'
  const { data } = await api.get<{ results: SjalRankingRow[] }>(`${prefix}${query.division}/`, {
    params,
  })
  return data.results
}
