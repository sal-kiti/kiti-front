import { describe, expect, it } from 'vitest'
import type { Athlete } from '@/services/kiti/athletes'
import { applyAthleteMatches, newCheckRow, parseSportIds } from '@/utils/athleteCheck'

const athlete = {
  id: 1,
  first_name: 'Ada',
  last_name: 'Example',
  organization_info: { abbreviation: 'CL' },
  info: [
    { type: 'licence', value: 'A', date_start: '2026-01-01', date_end: '2026-12-31' },
    { type: 'licence', value: 'Old', date_start: '2020-01-01', date_end: '2020-12-31' },
    { type: 'merit', value: 'Judge', date_start: '2026-01-01', date_end: '2026-12-31' },
  ],
} as unknown as Athlete

describe('athlete check utilities', () => {
  it('parses one trimmed sport ID per line', () => {
    expect(parseSportIds(' 1 \r\n\n2\n  ')).toEqual(['1', '2'])
  })

  it('reports missing and ambiguous athletes', () => {
    const row = newCheckRow('1')
    expect(applyAthleteMatches(row, [], null)).toMatchObject({
      status: 'error',
      error: 'tools.no_athletes_found',
    })
    expect(applyAthleteMatches(row, [athlete, athlete], null).error).toBe(
      'tools.multiple_athletes_found',
    )
  })

  it('fills athlete details without checking licences when no date is given', () => {
    expect(applyAthleteMatches(newCheckRow('1'), [athlete], null)).toMatchObject({
      status: 'updated',
      firstName: 'Ada',
      lastName: 'Example',
      organization: 'CL',
      licence: '',
      warning: '',
    })
  })

  it('leaves the organization empty for an athlete without one', () => {
    const unaffiliated = { ...athlete, organization_info: null } as unknown as Athlete
    expect(applyAthleteMatches(newCheckRow('1'), [unaffiliated], null)).toMatchObject({
      status: 'updated',
      firstName: 'Ada',
      organization: '',
    })
  })

  it('finds the licence valid on the date or warns when missing', () => {
    expect(applyAthleteMatches(newCheckRow('1'), [athlete], '2026-06-01')).toMatchObject({
      licence: 'A',
      warning: '',
    })
    expect(applyAthleteMatches(newCheckRow('1'), [athlete], '2025-06-01')).toMatchObject({
      licence: '',
      warning: 'tools.licence_missing',
    })
  })
})
