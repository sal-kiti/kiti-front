import type { AthleteResult } from '@/services/kiti/athletes'
import { formatDecimal, numericSortValue } from '@/utils/results'

export interface AthleteBest {
  key: string
  competitionId: number
  type: string
  category: string
  result: string
  date: string
}

export interface AthleteRecord extends AthleteBest {
  level: string
  typeAbbreviation: string
  numericResult: number | null
}

/** Formats a result with its result code, e.g. `DNF (12,3)`. */
export function formatAthleteResult(
  result: Pick<AthleteResult, 'result' | 'result_code' | 'decimals'>,
) {
  const value = formatDecimal(result.result, result.decimals)
  return result.result_code && value
    ? `${result.result_code} (${value})`
    : result.result_code || value
}

/** Results ordered by competition start date, newest first. */
export function sortByDate(results: AthleteResult[]) {
  return [...results].sort((a, b) =>
    b.competition.date_start.localeCompare(a.competition.date_start),
  )
}

/** Best result for each competition type and category. */
export function personalBests(results: AthleteResult[]): AthleteResult[] {
  const best = new Map<string, AthleteResult>()
  const ranked = [...results].sort((a, b) => Number(b.result ?? 0) - Number(a.result ?? 0))
  for (const item of ranked) {
    const key = `${item.competition.type}|${item.category}`
    if (!best.has(key)) best.set(key, item)
  }
  return [...best.values()].sort((a, b) =>
    a.competition.type_info.name.localeCompare(b.competition.type_info.name),
  )
}

/** Currently valid records; partial result records show the partial value. */
export function activeRecords(results: AthleteResult[]): AthleteRecord[] {
  return results
    .flatMap(recordsForAthlete)
    .toSorted((a, b) => a.typeAbbreviation.localeCompare(b.typeAbbreviation))
}

function recordsForAthlete(item: AthleteResult): AthleteRecord[] {
  return item.record.flatMap((record) => {
    if (record.date_end !== null) return []
    const partial = record.partial_result
      ? item.partial.find((part) => part.id === record.partial_result)
      : undefined
    if (record.partial_result && !partial) return []
    const suffix = partial ? ` - ${partial.type.name}` : ''
    return [
      {
        key: `${item.id}-${record.id}`,
        competitionId: item.competition.id,
        level: record.level,
        type: item.competition.type_info.name + suffix,
        typeAbbreviation: item.competition.type_info.abbreviation + suffix,
        category: record.category,
        result: partial
          ? formatDecimal(partial.value, partial.decimals)
          : formatAthleteResult(item),
        numericResult: numericSortValue(partial ? partial.value : item.result),
        date: item.competition.date_start,
      },
    ]
  })
}
