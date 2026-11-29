import { getAllReferenceItems } from './competitions'
import type { components } from './schema'

export type RecordLevel = components['schemas']['RecordLevel']
export type RecordRow = components['schemas']['RecordList']

export interface RecordQuery {
  sport: number
  level?: number
  category?: number[]
  type?: number[]
  /** `undefined` includes both approved and preliminary records. */
  approved?: boolean
  historical: boolean
}

export function getRecordLevels() {
  return getAllReferenceItems<RecordLevel>('recordlevels/')
}

/** Lists current records; multi-value filters are sent as comma-separated identifiers. */
export function getRecords(query: RecordQuery) {
  const { category, type, approved, historical, level, sport } = query
  return getAllReferenceItems<RecordRow>('recordlist/', {
    sport,
    historical,
    ...(level ? { level } : {}),
    ...(category?.length ? { category: category.join(',') } : {}),
    ...(type?.length ? { type: type.join(',') } : {}),
    ...(approved === undefined ? {} : { approved }),
  })
}
