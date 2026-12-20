import { describe, expect, it } from 'vitest'
import type { AthleteResult } from '@/services/kiti/athletes'
import {
  activeRecords,
  formatAthleteResult,
  informationValidity,
  isCurrentInformation,
  localIsoDate,
  personalBests,
  sortByDate,
} from '@/utils/athletes'

const make = (
  id: number,
  result: string | null,
  extra: Record<string, unknown> = {},
  competition: Record<string, unknown> = {},
) =>
  ({
    id,
    result,
    decimals: 1,
    category: 'M',
    partial: [],
    record: [],
    competition: {
      id: id * 10,
      name: `C${id}`,
      date_start: `2024-0${id}-01`,
      type: 1,
      type_info: { name: 'Rifle', abbreviation: 'R' },
      ...competition,
    },
    ...extra,
  }) as unknown as AthleteResult

describe('athlete utilities', () => {
  it('formats results with codes', () => {
    expect(formatAthleteResult({ result: '12.34', decimals: 1 })).toBe('12,3')
    expect(formatAthleteResult({ result: '12', decimals: 1, result_code: 'DNF' })).toBe(
      'DNF (12,0)',
    )
    expect(formatAthleteResult({ result: null, result_code: 'DNS' })).toBe('DNS')
  })

  it('sorts newest first without mutating the input', () => {
    const input = [make(1, '1'), make(3, '1'), make(2, '1')]
    expect(sortByDate(input).map((item) => item.id)).toEqual([3, 2, 1])
    expect(input.map((item) => item.id)).toEqual([1, 3, 2])
  })

  it('selects the best result per type and category', () => {
    const results = [
      make(1, '90'),
      make(2, '95'),
      make(3, '99', { category: 'W' }),
      make(4, '50', {}, { type: 2, type_info: { name: 'Air', abbreviation: 'A' } }),
    ]
    expect(personalBests(results).map((item) => item.id)).toEqual([4, 3, 2])
  })

  it('lists current records, using partial values when needed', () => {
    const results = [
      make(1, '99', {
        record: [
          { id: 1, level: 'NR', category: 'M', date_end: null, partial_result: null },
          { id: 2, level: 'OLD', category: 'M', date_end: '2020-01-01', partial_result: null },
          { id: 3, level: 'AR', category: 'M', date_end: null, partial_result: 7 },
          { id: 4, level: 'XX', category: 'M', date_end: null, partial_result: 8 },
        ],
        partial: [{ id: 7, type: { name: 'Prone' }, value: '50.5', decimals: 1 }],
      }),
    ]
    expect(activeRecords(results)).toEqual([
      expect.objectContaining({ level: 'NR', type: 'Rifle', result: '99,0', date: '2024-01-01' }),
      expect.objectContaining({
        level: 'AR',
        type: 'Rifle - Prone',
        typeAbbreviation: 'R - Prone',
        result: '50,5',
        competitionId: 10,
      }),
    ])
  })
})

describe('athlete information validity', () => {
  it('formats the local date', () => {
    expect(localIsoDate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05')
  })

  it('treats information as current on its start and end dates and with open ends', () => {
    const today = '2026-06-15'
    expect(isCurrentInformation({ date_start: '2026-06-15', date_end: '2026-06-15' }, today)).toBe(
      true,
    )
    expect(isCurrentInformation({ date_start: null, date_end: null }, today)).toBe(true)
    expect(isCurrentInformation({}, today)).toBe(true)
    expect(isCurrentInformation({ date_end: '2026-06-14' }, today)).toBe(false)
    expect(isCurrentInformation({ date_start: '2026-06-16' }, today)).toBe(false)
  })

  it('shows start and end dates to staff and only the end date to others', () => {
    const both = { date_start: '2026-01-01', date_end: '2026-12-31' }
    expect(informationValidity(both, true)).toEqual({
      key: 'athlete_page.valid_between',
      start: '2026-01-01',
      end: '2026-12-31',
    })
    expect(informationValidity(both, false)).toEqual({
      key: 'athlete_page.valid_until',
      date: '2026-12-31',
    })
    expect(informationValidity({ date_start: '2026-01-01', date_end: null }, true)).toEqual({
      key: 'athlete_page.valid_from',
      date: '2026-01-01',
    })
    expect(informationValidity({ date_start: '2026-01-01', date_end: null }, false)).toBeNull()
    expect(informationValidity({ date_start: null, date_end: null }, true)).toBeNull()
  })
})
