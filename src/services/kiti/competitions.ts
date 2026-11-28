import { api } from '@/boot/axios'
import type { components, paths } from './schema'

type CompetitionQuery = NonNullable<paths['/api/competitions/']['get']['parameters']['query']>
type CompetitionList = components['schemas']['PaginatedCompetitionList']

export async function getCompetitions(query: CompetitionQuery) {
  const { data } = await api.get<CompetitionList>('competitions/', { params: query })
  return data
}
