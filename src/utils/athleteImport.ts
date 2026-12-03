import type { components } from '@/services/kiti/schema'
import type { ResultImportRow } from '@/utils/resultImport'

type Organization = components['schemas']['Organization']
type Gender = components['schemas']['AthleteGenderEnum']

export interface AthleteImportPayload {
  sport_id: string
  first_name: string
  last_name: string
  organization: number
  gender: Gender
  date_of_birth?: string
}

export interface AthleteImportValidation {
  payload: AthleteImportPayload | null
  /** i18n keys */
  errors: string[]
  /** i18n keys */
  warnings: string[]
}

const genders = new Set<Gender>(['M', 'W', 'U', 'O'])
const maxSportIdLength = 15

/** Resolves an organization by abbreviation first, then by name; null when missing, ambiguous or unknown. */
function findOrganization(value: string, organizations: Organization[]) {
  let matches = organizations.filter((item) => item.abbreviation === value)
  if (matches.length === 0) matches = organizations.filter((item) => item.name === value)
  return matches
}

/** Validates one spreadsheet row the way the legacy athlete import did. */
export function validateAthleteRow(
  row: ResultImportRow,
  organizations: Organization[],
): AthleteImportValidation {
  const errors: string[] = []
  const warnings: string[] = []
  const sportId = row.sport_id ?? ''
  if (!sportId || sportId.length > maxSportIdLength) errors.push('athlete_import.missing_sport_id')
  if (!row.first_name) errors.push('athlete_import.missing_first_name')
  if (!row.last_name) errors.push('athlete_import.missing_last_name')

  const gender = row.gender as Gender | undefined
  if (!gender) errors.push('athlete_import.missing_gender')
  else if (!genders.has(gender)) errors.push('athlete_import.incorrect_gender')

  const birth = row.date_of_birth
  if (!birth) warnings.push('athlete_import.missing_date_of_birth')
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(birth)) errors.push('athlete_import.incorrect_date_of_birth')

  let organization: Organization | undefined
  if (!row.organization) errors.push('athlete_import.organization_missing')
  else {
    const matches = findOrganization(row.organization, organizations)
    if (matches.length > 1) errors.push('athlete_import.organization_multiple')
    else if (matches.length === 0) errors.push('athlete_import.organization_incorrect')
    else organization = matches[0]
  }

  if (errors.length > 0 || !organization) return { payload: null, errors, warnings }
  return {
    payload: {
      sport_id: sportId,
      first_name: row.first_name!,
      last_name: row.last_name!,
      organization: organization.id,
      gender: gender!,
      ...(birth ? { date_of_birth: birth } : {}),
    },
    errors,
    warnings,
  }
}
