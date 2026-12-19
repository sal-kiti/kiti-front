import type { Athlete } from '@/services/kiti/athletes'

export type AthleteCheckStatus = 'pending' | 'checking' | 'updated' | 'error'

export interface AthleteCheckRow {
  sportId: string
  status: AthleteCheckStatus
  firstName: string
  lastName: string
  organization: string
  licence: string
  /** i18n key */
  warning: string
  /** i18n key */
  error: string
}

/** Splits a pasted list into trimmed, non-empty sport IDs, one per line. */
export function parseSportIds(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

export function newCheckRow(sportId: string): AthleteCheckRow {
  return {
    sportId,
    status: 'pending',
    firstName: '',
    lastName: '',
    organization: '',
    licence: '',
    warning: '',
    error: '',
  }
}

/** Fills a row from the athletes matching its sport ID; a licence is checked only when a date is given. */
export function applyAthleteMatches(
  row: AthleteCheckRow,
  matches: Athlete[],
  date: string | null,
): AthleteCheckRow {
  if (matches.length !== 1) {
    return {
      ...row,
      status: 'error',
      error: matches.length === 0 ? 'tools.no_athletes_found' : 'tools.multiple_athletes_found',
    }
  }
  const athlete = matches[0]!
  const licence = date
    ? athlete.info
        .filter(
          (item) =>
            item.type === 'licence' &&
            !!item.date_start &&
            !!item.date_end &&
            item.date_start <= date &&
            item.date_end >= date,
        )
        .map((item) => item.value)
        .join(', ')
    : ''
  return {
    ...row,
    status: 'updated',
    firstName: athlete.first_name,
    lastName: athlete.last_name,
    // The schema marks it required, but athletes may have no organization.
    organization: athlete.organization_info?.abbreviation ?? '',
    licence,
    warning: date && !licence ? 'tools.licence_missing' : '',
  }
}
