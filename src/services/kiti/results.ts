import { api } from '@/boot/axios'
import { getAllReferenceItems } from '@/services/kiti/competitions'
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

type ResultPartialInput = Required<
  Pick<components['schemas']['PatchedResultPartial'], 'type' | 'order'>
> &
  Pick<
    components['schemas']['PatchedResultPartial'],
    'value' | 'decimals' | 'code' | 'time' | 'text'
  >
export type ResultImportInput = Omit<
  components['schemas']['Result'],
  'id' | 'permissions' | 'partial'
> & {
  partial?: ResultPartialInput[]
}

export async function getCompetitionResults(competition: number) {
  const { data } = await api.get<CompetitionResult[]>('resultlist/', {
    params: { competition, external: 1, ordering: 'category,position', 'fields!': 'competition' },
  })
  return data
}

export function getCompetitionRawResults(competition: number) {
  return getAllReferenceItems<components['schemas']['Result']>('results/', { competition })
}

export async function getResult(id: number) {
  const { data } = await api.get<components['schemas']['Result']>(`results/${id}/`)
  return data
}

export async function createImportedResult(result: ResultImportInput) {
  const { data } = await api.post<components['schemas']['Result']>('results/', result)
  return data
}

export async function updateResult(id: number, result: ResultImportInput) {
  const { data } = await api.put<components['schemas']['Result']>(`results/${id}/`, result)
  return data
}

export async function deleteResult(id: number) {
  await api.delete(`results/${id}/`)
}

export async function patchResultStatus(id: number, patch: ResultStatusPatch) {
  const { data } = await api.patch<components['schemas']['Result']>(`results/${id}/`, patch)
  return data
}
