import { describe, expect, it } from 'vitest'
import type { components } from '@/services/kiti/schema'
import { validateAthleteRow } from '@/utils/athleteImport'

const organizations = [
  { id: 1, name: 'Alpha Club', abbreviation: 'AC' },
  { id: 2, name: 'Beta', abbreviation: 'BE' },
  { id: 3, name: 'Twin', abbreviation: 'TW' },
  { id: 4, name: 'Twin', abbreviation: 'TX' },
] as components['schemas']['Organization'][]

const valid = {
  sport_id: '123',
  first_name: 'Ada',
  last_name: 'Example',
  organization: 'AC',
  gender: 'W',
  date_of_birth: '1990-05-06',
}

describe('validateAthleteRow', () => {
  it('builds a payload, matching organizations by abbreviation or name', () => {
    expect(validateAthleteRow(valid, organizations)).toEqual({
      payload: {
        sport_id: '123',
        first_name: 'Ada',
        last_name: 'Example',
        organization: 1,
        gender: 'W',
        date_of_birth: '1990-05-06',
      },
      errors: [],
      warnings: [],
    })
    expect(
      validateAthleteRow({ ...valid, organization: 'Beta' }, organizations).payload,
    ).toMatchObject({
      organization: 2,
    })
  })

  it('warns, but still imports, when the birth date is missing', () => {
    const { payload, warnings } = validateAthleteRow({ ...valid, date_of_birth: '' }, organizations)
    expect(warnings).toEqual(['athlete_import.missing_date_of_birth'])
    expect(payload).not.toHaveProperty('date_of_birth')
  })

  it('reports every missing or invalid field', () => {
    const result = validateAthleteRow(
      { sport_id: '1234567890123456', gender: 'X', date_of_birth: '6.5.1990' },
      organizations,
    )
    expect(result.payload).toBeNull()
    expect(result.errors).toEqual([
      'athlete_import.missing_sport_id',
      'athlete_import.missing_first_name',
      'athlete_import.missing_last_name',
      'athlete_import.incorrect_gender',
      'athlete_import.incorrect_date_of_birth',
      'athlete_import.organization_missing',
    ])
    expect(validateAthleteRow({ ...valid, gender: '' }, organizations).errors).toEqual([
      'athlete_import.missing_gender',
    ])
  })

  it('rejects unknown and ambiguous organizations', () => {
    expect(validateAthleteRow({ ...valid, organization: 'Nope' }, organizations).errors).toEqual([
      'athlete_import.organization_incorrect',
    ])
    expect(validateAthleteRow({ ...valid, organization: 'Twin' }, organizations).errors).toEqual([
      'athlete_import.organization_multiple',
    ])
  })
})
