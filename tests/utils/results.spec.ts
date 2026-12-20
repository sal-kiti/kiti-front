import { describe, expect, it } from 'vitest'
import type { CompetitionResult } from '@/services/kiti/results'
import {
  formatDecimal,
  formatRecordLevels,
  formatRecords,
  mediaResults,
  partialValue,
} from '@/utils/results'

function makeResult(overrides: Partial<CompetitionResult> = {}): CompetitionResult {
  return {
    id: 1,
    athlete: null,
    first_name: 'Ada',
    last_name: 'Example',
    team_members: [],
    organization: 'ABC',
    category: 'W (air)',
    elimination_category: null,
    result: '12.5',
    decimals: 1,
    position: 2,
    position_pre: 2,
    partial: [],
    record: [],
    approved: true,
    ...overrides,
  }
}

describe('mediaResults', () => {
  it('groups results, selects sport-specific positions and formats records and sums', () => {
    const exportText = mediaResults(
      [
        makeResult({
          id: 1,
          first_name: 'Ada',
          position: 1,
          position_pre: 2,
          organization: 'Club A',
          partial: [
            {
              id: 1,
              type: { id: 1, name: 'Full sum', abbreviation: 'fsum' },
              order: 1,
              value: '100',
              decimals: 0,
            },
          ],
          record: [
            { id: 1, level: 'NR', category: 'W', date_end: null, approved: true },
            { id: 2, level: 'WR', category: 'W', date_end: null, approved: false },
          ],
        }),
        makeResult({
          id: 2,
          first_name: 'Lee',
          last_name: 'Runner',
          position: 2,
          position_pre: 1,
          category: 'W',
          result: null,
          result_code: 'DNS',
        }),
        makeResult({ id: 3, team: true, first_name: '', last_name: 'Club Team', category: 'M' }),
      ],
      'Test competition',
      5,
      'Category',
    )

    // Legacy order: results without a value come last; records are listed by level only.
    expect(exportText).toContain(
      'Test competition, Category W: 2) Ada Example Club A 100 (12,5) NR WR, 1) Lee Runner ABC DNS',
    )
    expect(exportText).toContain('Test competition, Category M: 2) Club Team 12,5')
    expect(exportText.split('\r\n')).toHaveLength(2)
  })

  it('orders missing positions last and preserves empty names, codes and values', () => {
    const text = mediaResults(
      [
        makeResult({ first_name: 'Missing A', position: null }),
        makeResult({ first_name: 'Second', position: 2, result_code: 'DNS' }),
        makeResult({ first_name: '', last_name: '', organization: null, position: 1 }),
        makeResult({ first_name: 'Missing B', position: null, result: null }),
      ],
      'Meet',
      null,
      'Category',
    )
    expect(text).toBe(
      'Meet, Category W: 1)  12,5, 2) Second Example ABC DNS, Missing A Example ABC 12,5, Missing B Example ABC',
    )
  })
})

// Cases from the legacy RoundValueFilter, PartialValueFilter and ParseRecordsFilter unit tests.
describe('legacy result formatting cases', () => {
  const partial = [
    {
      id: 1,
      type: { id: 2, name: 'Finals', abbreviation: 'elim' },
      order: 1,
      value: '32.2',
      decimals: 1,
    },
    {
      id: 2,
      type: { id: 2, name: 'Finals', abbreviation: 'elim' },
      order: 2,
      value: '15.2',
      decimals: 0,
    },
  ]
  const records = [
    { id: 1, level: 'SE', approved: true, category: 'W20', date_end: null },
    { id: 2, level: 'SE', approved: false, category: 'W', date_end: null },
    { id: 3, level: 'WR', approved: true, category: 'W16', date_end: '2018-01-01' },
  ]

  it('rounds values with a comma separator', () => {
    expect(formatDecimal('22.34', 1)).toBe('22,3')
    expect(formatDecimal('22.35', 1)).toBe('22,4')
    expect(formatDecimal('abc', 1)).toBe('')
    expect(formatDecimal('22.11', Number.NaN)).toBe('22,11')
    // Accepted difference: the legacy filter showed nothing for a zero result.
    expect(formatDecimal('0', 1)).toBe('0,0')
  })

  it('formats a partial value by type and order', () => {
    const result = makeResult({ partial })
    expect(partialValue(result, 'elim-1')).toBe('32,2')
    expect(partialValue(result, 'elim-2')).toBe('15')
    expect(partialValue(result, 'elim-3')).toBe('')
    expect(partialValue(result, 'test-1')).toBe('')
    expect(partialValue(makeResult(), 'elim-1')).toBe('')
  })

  it('lists active records with preliminary records in brackets, or their levels only', () => {
    expect(formatRecords(makeResult({ record: records }))).toBe('SE W20, (SE W)')
    expect(formatRecordLevels({ record: records })).toBe('SE')
    expect(formatRecords(makeResult())).toBe('')
  })
})
