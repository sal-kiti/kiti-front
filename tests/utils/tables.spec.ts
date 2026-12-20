import { describe, expect, it } from 'vitest'
import { clickableRowClass, compareSortValues, createSortCollator } from '@/utils/tables'

describe('compareSortValues', () => {
  it('compares numbers numerically and text with the collator', () => {
    const collator = createSortCollator('en')
    expect(compareSortValues(9, 10, false, collator)).toBeLessThan(0)
    expect(compareSortValues('item 9', 'item 10', false, collator)).toBeLessThan(0)
    expect(compareSortValues('b', 'A', true, collator)).toBeLessThan(0)
  })

  it('keeps missing values last in either direction', () => {
    const collator = createSortCollator('en')
    for (const missing of [null, undefined, '', Number.NaN]) {
      expect(compareSortValues(missing, 1, false, collator)).toBeGreaterThan(0)
      expect(compareSortValues(missing, 1, true, collator)).toBeGreaterThan(0)
      expect(compareSortValues(1, missing, true, collator)).toBeLessThan(0)
    }
    expect(compareSortValues(null, '', false, collator)).toBe(0)
  })
})

describe('clickableRowClass', () => {
  it('marks rows as clickable', () => {
    expect(clickableRowClass()).toBe('clickable-row')
  })
})
