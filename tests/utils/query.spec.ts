import { describe, expect, it } from 'vitest'
import { queryDate, queryString } from '@/utils/query'

describe('route query values', () => {
  it('reads the first string value', () => {
    expect(queryString('a')).toBe('a')
    expect(queryString(['b', 'c'])).toBe('b')
    expect(queryString([null, 'c'])).toBe('')
    expect(queryString(null)).toBe('')
    expect(queryString(undefined)).toBe('')
  })

  it('keeps a valid calendar date at the start of the value', () => {
    expect(queryDate('2024-02-29')).toBe('2024-02-29')
    expect(queryDate('2024-01-01T12:00:00')).toBe('2024-01-01')
    expect(queryDate(['2024-12-31', 'x'])).toBe('2024-12-31')
  })

  it('drops malformed and impossible dates', () => {
    for (const value of [
      '',
      'abc',
      '2024-1-1',
      '2024-13-01',
      '2024-00-10',
      '2023-02-29',
      '2024-04-31',
    ]) {
      expect(queryDate(value), value).toBe('')
    }
    expect(queryDate(null)).toBe('')
    expect(queryDate(undefined)).toBe('')
  })
})
