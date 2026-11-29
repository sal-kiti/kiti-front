import { api } from '@/boot/axios'
import { getAllReferenceItems } from './competitions'
import type { components } from './schema'

export interface StatisticsQuery {
  sport: number
  category?: number[]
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
  page?: number
}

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

/** Lists ranked results; multi-value filters are sent as comma-separated identifiers. */
export async function getStatistics(query: StatisticsQuery) {
  const { category, level, type, organization, approved, trial, external, ...rest } = query
  const params = {
    ...rest,
    'fields!': 'partial',
    ...(category?.length ? { category: category.join(',') } : {}),
    ...(level?.length ? { level: level.join(',') } : {}),
    ...(type?.length ? { type: type.join(',') } : {}),
    ...(organization?.length ? { organization: organization.join(',') } : {}),
    ...(approved ? { approved: 1 } : {}),
    ...(trial ? { trial: 1 } : {}),
    ...(external ? { external: 1 } : {}),
  }
  const { data } = await api.get<StatisticsPage>('resultlist/', { params })
  return data
}

export function getCategories(sport: number) {
  return getAllReferenceItems<components['schemas']['Category']>('categories/', { sport })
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
