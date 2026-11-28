import { api } from '@/boot/axios'
import type { components, paths } from './schema'

type CompetitionQuery = NonNullable<paths['/api/competitions/']['get']['parameters']['query']>
type CompetitionList = components['schemas']['PaginatedCompetitionList']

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
  const { data } = await api.get<CompetitionList>('competitions/', { params: query })
  return data
}

export async function getCompetition(id: number) {
  const { data } = await api.get<CompetitionDetail>(`competitions/${id}/`)
  return data
}
