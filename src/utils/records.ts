import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import type { RecordLevel, RecordQuery, RecordRow } from '@/services/kiti/records'
import { formatDecimal } from '@/utils/results'

export interface RecordForm {
  level: string
  category: string[]
  type: string[]
  approved: boolean
  preliminary: boolean
  historical: boolean
}

export function emptyForm(): RecordForm {
  return {
    level: '',
    category: [],
    type: [],
    approved: true,
    preliminary: true,
    historical: false,
  }
}

function single(value: LocationQuery[string] | undefined) {
  const first = Array.isArray(value) ? value[0] : value
  return typeof first === 'string' ? first : ''
}

function ids(value: LocationQuery[string] | undefined) {
  const values = Array.isArray(value) ? value : [value]
  return [
    ...new Set(
      values
        .flatMap((item) => (typeof item === 'string' ? item.split(',') : []))
        .filter((id) => /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id))),
    ),
  ]
}

export function parseSport(query: LocationQuery) {
  const sport = single(query.sport)
  return /^[1-9]\d*$/.test(sport) ? Number(sport) : null
}

/** Reads the legacy-compatible query string; invalid values are dropped. */
export function parseForm(query: LocationQuery): RecordForm {
  return {
    level: ids(query.level)[0] ?? '',
    category: ids(query.category),
    type: ids(query.type),
    approved: single(query.approved) !== '0',
    preliminary: single(query.preliminary) !== '0',
    historical: single(query.historical) !== '',
  }
}

/** The national level is the default, as in the legacy search. */
export function defaultLevel(levels: RecordLevel[]) {
  const level = levels.find((item) => item.abbreviation === 'SE') ?? levels[0]
  return level ? String(level.id) : ''
}

/** Builds the route query; `load` makes the shared link run the search on opening. */
export function formToQuery(sport: number, form: RecordForm): LocationQueryRaw {
  return {
    sport: String(sport),
    ...(form.level ? { level: form.level } : {}),
    ...(form.category.length ? { category: form.category.join(',') } : {}),
    ...(form.type.length ? { type: form.type.join(',') } : {}),
    ...(form.approved ? {} : { approved: '0' }),
    ...(form.preliminary ? {} : { preliminary: '0' }),
    ...(form.historical ? { historical: '1' } : {}),
    load: '1',
  }
}

export function formToSearch(sport: number, form: RecordForm): RecordQuery {
  return {
    sport,
    ...(form.level ? { level: Number(form.level) } : {}),
    ...(form.category.length ? { category: form.category.map(Number) } : {}),
    ...(form.type.length ? { type: form.type.map(Number) } : {}),
    ...(form.approved !== form.preliminary ? { approved: form.approved } : {}),
    historical: form.historical,
  }
}

export interface RecordGroup {
  type: number
  name: string
  rows: RecordRow[]
}

/** Groups records by competition type and orders each group by category. */
export function groupByType(rows: RecordRow[]): RecordGroup[] {
  const groups = new Map<number, RecordGroup>()
  for (const row of rows) {
    const group = groups.get(row.type) ?? {
      type: row.type,
      name: row.result.competition.type_info.name,
      rows: [],
    }
    group.rows.push(row)
    groups.set(row.type, group)
  }
  return [...groups.values()]
    .map((group) => ({
      ...group,
      rows: group.rows.toSorted((a, b) => a.category.localeCompare(b.category)),
    }))
    .toSorted((a, b) => a.name.localeCompare(b.name))
}

/** Partial result records show the partial value instead of the total. */
export function recordValue(row: RecordRow) {
  return row.partial_result
    ? formatDecimal(row.partial_result.value, row.partial_result.decimals)
    : formatDecimal(row.result.result, row.result.decimals)
}

export function recordCategory(row: RecordRow) {
  return row.partial_result ? `${row.category} - ${row.partial_result.type.name}` : row.category
}
