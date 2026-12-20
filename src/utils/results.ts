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

/** Formats the active record levels shown in an athlete's result history. */
export function formatRecordLevels(result: Pick<CompetitionResult, 'record'>) {
  return [
    ...new Set(
      result.record.filter((record) => record.date_end === null).map((record) => record.level),
    ),
  ].join(' ')
}

export function resultTitle(result: CompetitionResult, teamLabel: string) {
  return result.team
    ? `${teamLabel}: ${result.last_name}`
    : `${result.first_name} ${result.last_name}`
}

/**
 * Builds the legacy media-ready text export, grouped and ordered like competition results. Records
 * are listed by level only, as in the legacy export.
 */
export function mediaResults(
  results: CompetitionResult[],
  competitionName: string,
  sportId: number | null,
  categoryLabel: string,
) {
  const positionKey = sportId === 5 || sportId === 9 ? 'position_pre' : 'position'
  const groups = new Map<string, CompetitionResult[]>()
  for (const result of results) {
    const category = (result.elimination_category || result.category || '').split('(')[0]!.trim()
    const group = groups.get(category) ?? []
    group.push(result)
    groups.set(category, group)
  }

  return [...groups]
    .map(([category, items]) => {
      // As in the legacy export, results without a value (such as DNS) come last.
      const sorted = items.toSorted((left, right) => {
        const missingResult = Number(left.result == null) - Number(right.result == null)
        if (missingResult) return missingResult
        const leftPosition = left[positionKey]
        const rightPosition = right[positionKey]
        if (leftPosition == null && rightPosition == null) return 0
        if (leftPosition == null) return 1
        if (rightPosition == null) return -1
        return leftPosition - rightPosition
      })
      const lines = sorted.map((result) => {
        const position = result[positionKey]
        const rank = position ? `${position % 100000}) ` : ''
        const name = result.team
          ? result.last_name
          : `${result.first_name} ${result.last_name} ${result.organization ?? ''}`.trim()
        const partial = partialValue(result, 'fsum-1')
        const formattedResult = formatDecimal(result.result, result.decimals)
        const value =
          result.result_code || (partial ? `${partial} (${formattedResult})` : formattedResult)
        const records = formatRecordLevels(result)
        const valueSuffix = value ? ` ${value}` : ''
        const recordsSuffix = records ? ` ${records}` : ''
        return `${rank}${name}${valueSuffix}${recordsSuffix}`
      })
      return `${competitionName}, ${categoryLabel} ${category}: ${lines.join(', ')}`
    })
    .join('\r\n')
}
