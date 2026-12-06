import { describe, expect, it } from 'vitest'
import type { CompetitionResult } from '@/services/kiti/results'
import { mediaResults } from '@/utils/results'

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

    expect(exportText).toContain('Test competition, Category W: 1) Lee Runner ABC DNS')
    expect(exportText).toContain('2) Ada Example Club A 100 (12,5) NR W, (WR W)')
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
