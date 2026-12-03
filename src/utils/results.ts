import type { CompetitionResult } from '@/services/kiti/results'

export function numericSortValue(value: string | number | null | undefined) {
  return value == null || value === '' ? null : Number(value)
}

export function partialValue(result: CompetitionResult, name: string) {
  const match = /^(.*)-(\d+)$/.exec(name)
  if (!match) return ''
  const partial = result.partial.find(
    (item) => item.type.abbreviation === match[1] && item.order === Number(match[2]),
  )
  if (!partial) return ''
  if (partial.text) return partial.text
  if (partial.value == null) return ''
  const value = Number(partial.value)
  if (!Number.isFinite(value)) return ''
  const formatted = Number.isInteger(partial.decimals)
    ? value.toFixed(partial.decimals)
    : String(value)
  return formatted.replace('.', ',')
}

/** Formats a decimal string with the given decimals and a comma separator. */
export function formatDecimal(value: string | number | null | undefined, decimals?: number) {
  const number = value == null || value === '' ? Number.NaN : Number(value)
  if (!Number.isFinite(number)) return ''
  return (Number.isInteger(decimals) ? number.toFixed(decimals) : String(number)).replace('.', ',')
}

export function formatResult(result: CompetitionResult) {
  const formatted = formatDecimal(result.result, result.decimals)
  return result.result_code && formatted
    ? `${result.result_code} (${formatted})`
    : result.result_code || formatted
}

export function formatRecords(result: CompetitionResult) {
  return [
    ...new Set(
      result.record
        .filter((record) => record.date_end === null)
        .map((record) => {
          const label = `${record.level} ${record.category}`
          return record.approved ? label : `(${label})`
        }),
    ),
  ].join(', ')
}

export function resultTitle(result: CompetitionResult, teamLabel: string) {
  return result.team
    ? `${teamLabel}: ${result.last_name}`
    : `${result.first_name} ${result.last_name}`
}
