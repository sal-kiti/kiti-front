import { getAllReferenceItems } from './competitions'
import { api } from '@/boot/axios'
import type { components } from './schema'

export type RecordLevel = components['schemas']['RecordLevel']
export type RecordRow = components['schemas']['RecordList']

export interface RecordQuery {
  sport?: number
  level?: number
  category?: number[]
  type?: number[]
  /** `undefined` includes both approved and preliminary records. */
  approved?: boolean
  historical?: boolean
}

export function getRecordLevels() {
  return getAllReferenceItems<RecordLevel>('recordlevels/')
}

/** Lists current records; multi-value filters are sent as comma-separated identifiers. */
export function getRecords(query: RecordQuery) {
  const { category, type, approved, historical, level, sport } = query
  return getAllReferenceItems<RecordRow>('recordlist/', {
    ...(sport === undefined ? {} : { sport }),
    ...(historical === undefined ? {} : { historical }),
    ...(level ? { level } : {}),
    ...(category?.length ? { category: category.join(',') } : {}),
    ...(type?.length ? { type: type.join(',') } : {}),
    ...(approved === undefined ? {} : { approved }),
  })
}

export async function updateRecordStatus(
  id: number,
  status: Pick<components['schemas']['PatchedRecord'], 'approved' | 'historical'>,
) {
  const { data } = await api.patch<components['schemas']['Record']>(`records/${id}/`, status)
  return data
}

export async function deleteRecord(id: number) {
  await api.delete(`records/${id}/`)
}
