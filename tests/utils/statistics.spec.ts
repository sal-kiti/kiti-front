import { describe, expect, it } from 'vitest'
import {
  canCreateStatisticsLinks,
  emptyForm,
  formToQuery,
  formToSearch,
  clearDisabledFilters,
  hasExtraValues,
  parseForm,
  parseSport,
  savedLinkBase,
} from '@/utils/statistics'

describe('statistics query utilities', () => {
  it('drops impossible calendar dates', () => {
    expect(parseForm({ start: '2024-02-30', end: '2023-02-29' })).toMatchObject({
      start: '',
      end: '',
    })
    expect(parseForm({ start: '2024-02-29' }).start).toBe('2024-02-29')
  })

  it('parses legacy-compatible query values and drops invalid ones', () => {
    const form = parseForm({
      category: '1,2,x,0',
      division: '9,y',
      level: ['3', '4'],
      type: ['5', '7,8'],
      organization: ['6', '7'],
      start: '2024-01-02T00:00:00',
      end: 'bad',
      max_results: '50',
      group_results: '3',
      approved: '1',
      trial: '1',
      external: '1',
      result_gte: '1,5',
      result_lte: 'abc',
      gender: 'W',
    })
    expect(form).toEqual({
      category: ['1', '2'],
      division: ['9'],
      level: ['3', '4'],
      type: ['5', '7', '8'],
      organization: ['6', '7'],
      start: '2024-01-02',
      end: '',
      maxResults: '50',
      groupResults: '3',
      approved: true,
      trial: true,
      external: true,
      resultGte: '1.5',
      resultLte: '',
      gender: 'W',
    })
    for (const value of ['M,W', 'U', 'w', '']) expect(parseForm({ gender: value }).gender).toBe('')
  })

  it('restores repeated list filters and ignores unsafe numeric IDs', () => {
    expect(
      parseForm({
        category: ['1', '2,1'],
        type: ['3', '99999999999999999999'],
        organization: ['4', null, '5'],
      }),
    ).toMatchObject({
      category: ['1', '2'],
      type: ['3'],
      organization: ['4', '5'],
    })
  })

  it('uses defaults for missing or unsupported values', () => {
    expect(parseForm({ max_results: '7', group_results: '11' })).toEqual(emptyForm())
    expect(parseForm({ category: null })).toEqual(emptyForm())
  })

  it('parses the sport', () => {
    expect(parseSport({ sport: '4' })).toBe(4)
    expect(parseSport({ sport: ['4', '5'] })).toBe(4)
    expect(parseSport({ sport: '0' })).toBeNull()
    expect(parseSport({})).toBeNull()
  })

  it('round-trips a form through the route query and API search', () => {
    const form = {
      ...emptyForm(),
      category: ['1'],
      division: ['6', '7'],
      level: ['2', '3'],
      type: ['4'],
      organization: ['5'],
      start: '2024-01-01',
      end: '2024-12-31',
      maxResults: '100',
      groupResults: '2',
      approved: true,
      trial: true,
      external: true,
      resultGte: '10,5',
      resultLte: '20',
      gender: 'M' as const,
    }
    const query = formToQuery(9, form)
    expect(query).toEqual({
      sport: '9',
      category: '1',
      division: '6,7',
      level: '2,3',
      type: '4',
      organization: '5',
      start: '2024-01-01',
      end: '2024-12-31',
      group_results: '2',
      approved: '1',
      trial: '1',
      external: '1',
      result_gte: '10.5',
      result_lte: '20',
      gender: 'M',
      max_results: '100',
      load: '1',
    })
    expect(parseForm(query as Record<string, string>)).toEqual({
      ...form,
      resultGte: '10.5',
    })
    expect(formToSearch(9, form)).toEqual({
      sport: 9,
      limit: 100,
      category: [1],
      division: [6, 7],
      level: [2, 3],
      type: [4],
      organization: [5],
      start: '2024-01-01',
      end: '2024-12-31',
      group_results: 2,
      approved: true,
      trial: true,
      external: true,
      result_gte: '10.5',
      result_lte: '20',
      gender: 'M',
    })
  })

  it('keeps an empty form minimal', () => {
    expect(formToQuery(1, emptyForm())).toEqual({ sport: '1', load: '1' })
    expect(formToSearch(1, emptyForm())).toEqual({ sport: 1, limit: 25 })
  })

  it('detects values that need the extra fields to be visible', () => {
    expect(hasExtraValues(emptyForm())).toBe(false)
    for (const change of [
      { organization: ['1'] },
      { approved: true },
      { trial: true },
      { external: true },
      { groupResults: '2' },
      { resultGte: '1' },
      { resultLte: '1' },
      { maxResults: '10' },
      { gender: 'W' as const },
    ]) {
      expect(hasExtraValues({ ...emptyForm(), ...change })).toBe(true)
    }
  })

  it('clears the filters that no enabled feature adds', () => {
    const form = { ...emptyForm(), division: ['1'], gender: 'W' as const, category: ['2'] }
    clearDisabledFilters(form, (filter) => filter === 'gender')
    expect(form).toMatchObject({ division: [], gender: 'W', category: ['2'] })
    clearDisabledFilters(form, () => false)
    expect(form).toMatchObject({ division: [], gender: '', category: ['2'] })
  })

  it('lets staff and superusers create saved links, as the backend does', () => {
    const user = { is_authenticated: true, is_staff: false, is_superuser: false }
    expect(canCreateStatisticsLinks({ userStatus: 'ready', user })).toBe(false)
    expect(
      canCreateStatisticsLinks({ userStatus: 'ready', user: { ...user, is_staff: true } }),
    ).toBe(true)
    expect(
      canCreateStatisticsLinks({ userStatus: 'ready', user: { ...user, is_superuser: true } }),
    ).toBe(true)
    expect(
      canCreateStatisticsLinks({ userStatus: 'loading', user: { ...user, is_staff: true } }),
    ).toBe(false)
    expect(
      canCreateStatisticsLinks({
        userStatus: 'ready',
        user: { ...user, is_authenticated: false, is_staff: true },
      }),
    ).toBe(false)
  })

  it('turns saved search terms into an unrun search and lists the terms it leaves out', () => {
    const link =
      '?fields!=partial&sport=1&category=3,4&division=2&type=5&start=2024-01-01&end=2024-12-31&limit=100&group_results=2&approved=1&gender=W&page=4'
    const all = () => true
    const none = () => false
    expect(savedLinkBase(link, all)).toEqual({
      query: {
        sport: '1',
        category: '3,4',
        division: '2',
        type: '5',
        start: '2024-01-01',
        end: '2024-12-31',
        group_results: '2',
        approved: '1',
        gender: 'W',
        max_results: '100',
      },
      dropped: [],
    })
    expect(savedLinkBase(link, none)?.dropped).toEqual(['division', 'gender'])
    expect(savedLinkBase('sport=2&limit=25&result_gte=1,5', none)).toEqual({
      query: { sport: '2', result_gte: '1.5' },
      dropped: ['result_gte'],
    })
    expect(savedLinkBase('?category=3', all)).toBeNull()
  })

  it('treats a saved gender listing both genders as no gender filter, as the backend does', () => {
    for (const gender of ['M,W', 'W,M']) {
      expect(savedLinkBase(`?sport=1&gender=${gender}`, () => true)).toEqual({
        query: { sport: '1' },
        dropped: [],
      })
    }
    for (const gender of ['M,M', 'M,U', 'M,W,U']) {
      expect(savedLinkBase(`?sport=1&gender=${gender}`, () => true)?.dropped).toEqual(['gender'])
    }
    expect(savedLinkBase('?sport=1&gender=M,W', () => false)?.dropped).toEqual(['gender'])
  })
})
