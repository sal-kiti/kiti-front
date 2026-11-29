import type { CompetitionResult } from '@/services/kiti/results'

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
  return Number.isFinite(value)
    ? (Number.isInteger(partial.decimals)
        ? value.toFixed(partial.decimals)
        : String(value)
      ).replace('.', ',')
    : ''
}

export function formatResult(result: CompetitionResult) {
  const value = result.result
  const number = value == null || value === '' ? '' : Number(value)
  const formatted =
    number === '' || !Number.isFinite(number)
      ? ''
      : (Number.isInteger(result.decimals)
          ? number.toFixed(result.decimals)
          : String(number)
        ).replace('.', ',')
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
