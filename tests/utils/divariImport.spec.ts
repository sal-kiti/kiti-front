import { describe, expect, it } from 'vitest'
import { findExistingResult, parseDivariRow, seasonsContaining } from '@/utils/divariImport'
import type { DivariResult, DivariSeason } from '@/services/kiti/divari'

describe('parseDivariRow', () => {
  it('maps legacy Finnish bow names and target text to backend values', () => {
    expect(
      parseDivariRow({ athlete: 'Aino', bow: 'Talja', target: '60 cm', result: '540' }, 3).payload,
    ).toEqual({
      competition: 3,
      athlete: 'Aino',
      bow_type: 'compound',
      target_type: '60',
      result: 540,
    })
    expect(
      parseDivariRow({ athlete: 'A', bow: 'tähtäin', target: '40', result: '0' }, 1).payload
        ?.bow_type,
    ).toBe('recurve')
    expect(
      parseDivariRow({ athlete: 'A', bow: 'VAISTO', target: '122cm', result: '1' }, 1).payload,
    ).toMatchObject({ bow_type: 'barebow', target_type: '122' })
  })

  it('accepts backend bow values and alternative column names', () => {
    const parsed = parseDivariRow(
      { name: 'Aino', bow_type: 'junrecurve', target_type: '80', result: '720' },
      1,
    )
    expect(parsed.errors).toEqual([])
    expect(parsed.payload).toMatchObject({ athlete: 'Aino', bow_type: 'junrecurve', result: 720 })
  })

  it('reports every missing field', () => {
    const parsed = parseDivariRow({}, 1)
    expect(parsed.payload).toBeNull()
    expect(parsed.errors).toEqual([
      'divari.import_error.missing_athlete',
      'divari.import_error.missing_bow',
      'divari.import_error.missing_target',
      'divari.import_error.invalid_result',
    ])
  })

  it.each([
    [{ bow: 'crossbow' }, 'divari.import_error.invalid_bow'],
    [{ target: '50' }, 'divari.import_error.invalid_target'],
    [{ target: '400' }, 'divari.import_error.invalid_target'],
    [{ result: '721' }, 'divari.import_error.invalid_result'],
    [{ result: '-1' }, 'divari.import_error.invalid_result'],
    [{ result: '500.5' }, 'divari.import_error.invalid_result'],
  ])('rejects %o', (override, error) => {
    const row = { athlete: 'Aino', bow: 'recurve', target: '40', result: '500', ...override }
    expect(parseDivariRow(row, 1)).toMatchObject({ payload: null, errors: [error] })
  })
})

describe('Divari import matching', () => {
  const existing = [
    { id: 1, athlete: 'Aino', bow_type: 'recurve', target_type: '40' },
    { id: 2, athlete: 'Aino', bow_type: 'compound', target_type: '40' },
  ] as DivariResult[]

  it('matches results by athlete, bow and target', () => {
    const payload = {
      competition: 1,
      athlete: 'Aino',
      bow_type: 'compound',
      target_type: '40',
      result: 1,
    } as const
    expect(findExistingResult(existing, payload)?.id).toBe(2)
    expect(findExistingResult(existing, { ...payload, target_type: '60' })).toBeUndefined()
  })

  it('selects seasons whose inclusive range contains the date', () => {
    const seasons = [
      { id: 1, date_start: '2025-01-01', date_end: '2025-06-30' },
      { id: 2, date_start: '2025-06-30', date_end: '2025-12-31' },
      { id: 3, date_start: '2026-01-01', date_end: '2026-12-31' },
    ] as DivariSeason[]
    expect(seasonsContaining(seasons, '2025-06-30').map((season) => season.id)).toEqual([1, 2])
    expect(seasonsContaining(seasons, '2024-12-31')).toEqual([])
  })
})
