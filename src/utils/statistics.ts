import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import type { StatisticsFilter } from '@/features/registry'
import type { StatisticsGender, StatisticsQuery } from '@/services/kiti/statistics'

export const maxResultOptions = [10, 25, 50, 100]
export const defaultMaxResults = 25

export interface StatisticsForm {
  category: string[]
  division: string[]
  level: string[]
  type: string[]
  organization: string[]
  start: string
  end: string
  maxResults: string
  groupResults: string
  approved: boolean
  trial: boolean
  external: boolean
  resultGte: string
  resultLte: string
  gender: StatisticsGender | ''
}

export function emptyForm(): StatisticsForm {
  return {
    category: [],
    division: [],
    level: [],
    type: [],
    organization: [],
    start: '',
    end: '',
    maxResults: String(defaultMaxResults),
    groupResults: '',
    approved: false,
    trial: false,
    external: false,
    resultGte: '',
    resultLte: '',
    gender: '',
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

function isoDate(value: string) {
  const date = /^(\d{4}-\d{2}-\d{2})/.exec(value)
  return date ? date[1]! : ''
}

function decimal(value: string) {
  const normalized = value.trim().replace(',', '.')
  return /^-?\d+(\.\d+)?$/.test(normalized) ? normalized : ''
}

/** Reads the legacy-compatible query string; invalid values are dropped. */
export function parseForm(query: LocationQuery): StatisticsForm {
  const limit = single(query.max_results)
  const group = single(query.group_results)
  return {
    category: ids(query.category),
    division: ids(query.division),
    level: ids(query.level),
    type: ids(query.type),
    organization: ids(query.organization),
    start: isoDate(single(query.start)),
    end: isoDate(single(query.end)),
    maxResults: maxResultOptions.map(String).includes(limit) ? limit : String(defaultMaxResults),
    groupResults: /^([1-9]|10)$/.test(group) ? group : '',
    approved: single(query.approved) !== '',
    trial: single(query.trial) !== '',
    external: single(query.external) !== '',
    resultGte: decimal(single(query.result_gte)),
    resultLte: decimal(single(query.result_lte)),
    gender: gender(single(query.gender)),
  }
}

/** Only one gender can be filtered by, as in the legacy form. */
function gender(value: string): StatisticsGender | '' {
  return value === 'M' || value === 'W' ? value : ''
}

/** Clears the values of filters that no enabled feature adds to the search. */
export function clearDisabledFilters(
  form: StatisticsForm,
  isEnabled: (filter: StatisticsFilter) => boolean,
) {
  if (!isEnabled('division')) form.division = []
  if (!isEnabled('gender')) form.gender = ''
}

export function parseSport(query: LocationQuery) {
  const sport = single(query.sport)
  return /^[1-9]\d*$/.test(sport) ? Number(sport) : null
}

/** Builds the route query; `load` makes the shared link run the search on opening. */
export function formToQuery(sport: number, form: StatisticsForm): LocationQueryRaw {
  return {
    sport: String(sport),
    ...(form.category.length ? { category: form.category.join(',') } : {}),
    ...(form.division.length ? { division: form.division.join(',') } : {}),
    ...(form.level.length ? { level: form.level.join(',') } : {}),
    ...(form.type.length ? { type: form.type.join(',') } : {}),
    ...(form.organization.length ? { organization: form.organization.join(',') } : {}),
    ...(form.start ? { start: form.start } : {}),
    ...(form.end ? { end: form.end } : {}),
    ...(form.groupResults ? { group_results: form.groupResults } : {}),
    ...(form.approved ? { approved: '1' } : {}),
    ...(form.trial ? { trial: '1' } : {}),
    ...(form.external ? { external: '1' } : {}),
    ...(decimal(form.resultGte) ? { result_gte: decimal(form.resultGte) } : {}),
    ...(decimal(form.resultLte) ? { result_lte: decimal(form.resultLte) } : {}),
    ...(form.gender ? { gender: form.gender } : {}),
    ...(form.maxResults !== String(defaultMaxResults) ? { max_results: form.maxResults } : {}),
    load: '1',
  }
}

export function formToSearch(sport: number, form: StatisticsForm): StatisticsQuery {
  return {
    sport,
    limit: Number(form.maxResults),
    ...(form.category.length ? { category: form.category.map(Number) } : {}),
    ...(form.division.length ? { division: form.division.map(Number) } : {}),
    ...(form.level.length ? { level: form.level.map(Number) } : {}),
    ...(form.type.length ? { type: form.type.map(Number) } : {}),
    ...(form.organization.length ? { organization: form.organization.map(Number) } : {}),
    ...(form.start ? { start: form.start } : {}),
    ...(form.end ? { end: form.end } : {}),
    ...(form.groupResults ? { group_results: Number(form.groupResults) } : {}),
    ...(form.approved ? { approved: true } : {}),
    ...(form.trial ? { trial: true } : {}),
    ...(form.external ? { external: true } : {}),
    ...(decimal(form.resultGte) ? { result_gte: decimal(form.resultGte) } : {}),
    ...(decimal(form.resultLte) ? { result_lte: decimal(form.resultLte) } : {}),
    ...(form.gender ? { gender: form.gender } : {}),
  }
}

/** True when the form contains values that only the extra-fields section shows. */
export function hasExtraValues(form: StatisticsForm) {
  return (
    form.organization.length > 0 ||
    form.approved ||
    form.trial ||
    form.external ||
    form.groupResults !== '' ||
    form.resultGte !== '' ||
    form.resultLte !== '' ||
    form.gender !== '' ||
    form.maxResults !== String(defaultMaxResults)
  )
}
