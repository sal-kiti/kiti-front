import { api } from '@/boot/axios'
import type { components } from './schema'

// The competition-filtered endpoint disables pagination; nullable relations differ from the schema.
export type CompetitionResult = Omit<
  components['schemas']['ResultLimited'],
  'competition' | 'athlete' | 'organization' | 'category' | 'elimination_category'
> & {
  athlete: components['schemas']['AthleteLimited'] | null
  organization: string | null
  category: string | null
  elimination_category: string | null
}

export type ResultStatusPatch = Pick<components['schemas']['PatchedResult'], 'approved' | 'public'>

export async function getCompetitionResults(competition: number) {
  const { data } = await api.get<CompetitionResult[]>('resultlist/', {
    params: { competition, external: 1, ordering: 'category,position', 'fields!': 'competition' },
  })
  return data
}

export async function patchResultStatus(id: number, patch: ResultStatusPatch) {
  const { data } = await api.patch<components['schemas']['Result']>(`results/${id}/`, patch)
  return data
}
