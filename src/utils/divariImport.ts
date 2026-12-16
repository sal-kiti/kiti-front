import type { ResultImportRow } from '@/utils/resultImport'
import type {
  DivariBowType,
  DivariResult,
  DivariResultInput,
  DivariSeason,
} from '@/services/kiti/divari'

type DivariTargetType = NonNullable<DivariResult['target_type']>

export type DivariImportErrorKey =
  | 'divari.import_error.missing_athlete'
  | 'divari.import_error.missing_bow'
  | 'divari.import_error.invalid_bow'
  | 'divari.import_error.missing_target'
  | 'divari.import_error.invalid_target'
  | 'divari.import_error.invalid_result'

export type ParsedDivariRow = {
  athlete: string
  bow: string
  target: string
  result: string
  payload: DivariResultInput | null
  errors: DivariImportErrorKey[]
}

/** The backend's score limit; the legacy importer used a narrower 0–600 range. */
export const DIVARI_MAX_RESULT = 720

const bowTypes: Readonly<Record<string, DivariBowType>> = Object.freeze({
  recurve: 'recurve',
  tähtäin: 'recurve',
  compound: 'compound',
  talja: 'compound',
  barebow: 'barebow',
  vaisto: 'barebow',
  longbow: 'longbow',
  junrecurve: 'junrecurve',
  juncompound: 'juncompound',
  junbarebow: 'junbarebow',
})

const targetPattern = /(?:^|\D)(40|60|80|122)(?:\D|$)/

function parseBow(value: string): DivariBowType | null {
  return bowTypes[value.toLowerCase()] ?? null
}

function parseTarget(value: string): DivariTargetType | null {
  const match = targetPattern.exec(value)
  return match ? (match[1] as DivariTargetType) : null
}

function parseResult(value: string): number | null {
  if (!/^\d+$/.test(value)) return null
  const result = Number(value)
  return result <= DIVARI_MAX_RESULT ? result : null
}

/**
 * Validates one spreadsheet row. Bow types accept backend values and the legacy Finnish
 * names; target types accept any text containing a supported target size, such as `40 cm`.
 */
export function parseDivariRow(row: ResultImportRow, competition: number): ParsedDivariRow {
  const athlete = row.athlete ?? row.name ?? ''
  const bow = row.bow ?? row.bow_type ?? ''
  const target = row.target ?? row.target_type ?? ''
  const result = row.result ?? ''
  const errors: DivariImportErrorKey[] = []

  const bowType = parseBow(bow)
  const targetType = parseTarget(target)
  const score = parseResult(result)
  if (!athlete) errors.push('divari.import_error.missing_athlete')
  if (!bow) errors.push('divari.import_error.missing_bow')
  else if (!bowType) errors.push('divari.import_error.invalid_bow')
  if (!target) errors.push('divari.import_error.missing_target')
  else if (!targetType) errors.push('divari.import_error.invalid_target')
  if (score === null) errors.push('divari.import_error.invalid_result')

  const payload =
    errors.length === 0 && bowType && targetType && score !== null
      ? { competition, athlete, bow_type: bowType, target_type: targetType, result: score }
      : null
  return { athlete, bow, target, result, payload, errors }
}

/** Finds the stored result that the backend's competition/bow/target/athlete uniqueness matches. */
export function findExistingResult(
  existing: readonly DivariResult[],
  payload: DivariResultInput,
): DivariResult | undefined {
  return existing.find(
    (item) =>
      item.athlete === payload.athlete &&
      item.bow_type === payload.bow_type &&
      item.target_type === payload.target_type,
  )
}

/** Seasons whose inclusive ISO date range contains the competition date. */
export function seasonsContaining(seasons: readonly DivariSeason[], date: string): DivariSeason[] {
  return seasons.filter((season) => date >= season.date_start && date <= season.date_end)
}
