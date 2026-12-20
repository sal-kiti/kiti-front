import type { LocationQuery } from 'vue-router'

type QueryValue = LocationQuery[string] | undefined

/** The first string value of a route query parameter, or an empty string. */
export function queryString(value: QueryValue): string {
  const first = Array.isArray(value) ? value[0] : value
  return typeof first === 'string' ? first : ''
}

/**
 * The calendar date at the start of a query value as `YYYY-MM-DD`, or an empty string. Like the
 * legacy forms, which read the first ten characters, a time part such as `T00:00` is ignored;
 * impossible dates such as `2024-02-30` are dropped instead of being sent to the API.
 */
export function queryDate(value: QueryValue): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(queryString(value))
  if (!match) return ''
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number]
  const parsed = new Date(Date.UTC(year, month - 1, day))
  const valid =
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  return valid ? match[0] : ''
}
