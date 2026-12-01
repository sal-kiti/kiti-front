import { api } from '@/boot/axios'
import type { components } from '@/services/kiti/schema'
import { getAllReferenceItems } from '@/services/kiti/competitions'

export type Organization = components['schemas']['Organization']
export type Area = components['schemas']['Area']
export type CompetitionType = components['schemas']['CompetitionType']

/** Fetches every organization, including external and historical ones. */
export function getAllOrganizations() {
  return getAllReferenceItems<Organization>('organizations/')
}

/** Organizations managed by the current user, excluding historical organizations. */
export function getManagedOrganizations(includeHistorical = false) {
  return getAllReferenceItems<Organization>(
    'organizations/',
    includeHistorical ? { own: true } : { own: true, historical: false },
  )
}

export function getAreas() {
  return getAllReferenceItems<Area>('areas/')
}

export async function getCompetitionType(id: number) {
  const { data } = await api.get<CompetitionType>(`competitiontypes/${id}/`)
  return data
}
