import { describe, expect, it } from 'vitest'
import type { RecordLevel, RecordRow } from '@/services/kiti/records'
import {
  defaultLevel,
  emptyForm,
  formToQuery,
  formToSearch,
  groupByType,
  parseForm,
  parseSport,
  recordCategory,
  recordValue,
} from '@/utils/records'

const row = (id: number, type: number, typeName: string, category: string, extra = {}) =>
  ({
    id,
    type,
    category,
    result: { result: '598.5', decimals: 1, competition: { type_info: { name: typeName } } },
    partial_result: null,
    ...extra,
  }) as unknown as RecordRow

describe('record utilities', () => {
  it('parses valid query values and drops invalid ones', () => {
    expect(parseSport({ sport: '3' })).toBe(3)
    expect(parseSport({ sport: 'x' })).toBeNull()
    expect(
      parseForm({
        level: ['2', '3'],
        category: ['1,x', '4,1'],
        type: ['5', '6'],
        approved: '0',
        preliminary: '0',
        historical: '1',
      }),
    ).toEqual({
      level: '2',
      category: ['1', '4'],
      type: ['5', '6'],
      approved: false,
      preliminary: false,
      historical: true,
    })
    expect(parseForm({})).toEqual(emptyForm())
  })

  it('restores repeated list filters and ignores unsafe numeric IDs', () => {
    expect(
      parseForm({
        category: ['1', '2,1'],
        type: ['3', '99999999999999999999'],
      }),
    ).toMatchObject({ category: ['1', '2'], type: ['3'] })
  })

  it('builds the route query and search parameters', () => {
    const form = { ...emptyForm(), level: '2', category: ['1', '4'], historical: true }
    expect(formToQuery(3, form)).toEqual({
      sport: '3',
      level: '2',
      category: '1,4',
      historical: '1',
      load: '1',
    })
    expect(formToSearch(3, form)).toEqual({
      sport: 3,
      level: 2,
      category: [1, 4],
      historical: true,
    })
    const approvedOnly = { ...emptyForm(), preliminary: false, type: ['5'] }
    expect(formToQuery(3, approvedOnly)).toMatchObject({ preliminary: '0', type: '5' })
    expect(formToSearch(3, approvedOnly)).toMatchObject({ approved: true, type: [5] })
    expect(formToSearch(3, { ...emptyForm(), approved: false })).toMatchObject({
      approved: false,
    })
    expect(formToQuery(3, { ...emptyForm(), approved: false })).toMatchObject({ approved: '0' })
  })

  it('selects the national level by default', () => {
    const levels = [
      { id: 1, abbreviation: 'AL' },
      { id: 2, abbreviation: 'SE' },
    ] as RecordLevel[]
    expect(defaultLevel(levels)).toBe('2')
    expect(defaultLevel(levels.slice(0, 1))).toBe('1')
    expect(defaultLevel([])).toBe('')
  })

  it('groups by type name and orders categories', () => {
    const groups = groupByType([
      row(1, 2, 'Rifle', 'W'),
      row(2, 1, 'Air', 'M'),
      row(3, 2, 'Rifle', 'M'),
    ])
    expect(groups.map((group) => group.name)).toEqual(['Air', 'Rifle'])
    expect(groups[1]!.rows.map((item) => item.id)).toEqual([3, 1])
  })

  it('shows partial result values and categories', () => {
    expect(recordValue(row(1, 1, 'Air', 'M'))).toBe('598,5')
    expect(recordCategory(row(1, 1, 'Air', 'M'))).toBe('M')
    const partial = row(1, 1, 'Air', 'M', {
      partial_result: { value: '100', decimals: 0, type: { name: 'Prone' } },
    })
    expect(recordValue(partial)).toBe('100')
    expect(recordCategory(partial)).toBe('M - Prone')
  })
})
