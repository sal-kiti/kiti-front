import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'
import { fakeCompetition } from '../fixtures/competitions'
import type { AthleteResult } from '@/services/kiti/athletes'

const { getAthleteResults } = vi.hoisted(() => ({ getAthleteResults: vi.fn() }))
vi.mock('@/services/kiti/athletes', () => ({ getAthleteResults }))
import AthleteResults from '@/components/AthleteResults.vue'

const result = (id: number, value: string, extra: Record<string, unknown> = {}) =>
  ({
    id,
    result: value,
    decimals: 1,
    category: 'M',
    position: 1,
    approved: true,
    partial: [],
    record: [],
    info: 'note',
    competition: { ...fakeCompetition, id: id * 10, date_start: `2024-0${id}-01` },
    ...extra,
  }) as unknown as AthleteResult

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/competitions/:id', name: 'competition-details', component: {} }],
})
const mountResults = (id = 1) =>
  mountWithDefaults(AthleteResults, { props: { athleteId: id }, global: { plugins: [router] } })

enableAutoUnmount(afterEach)
describe('AthleteResults', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockLocale.value = 'en'
  })

  it('shows personal bests, records and results newest first with competition links', async () => {
    getAthleteResults.mockResolvedValue([
      result(1, '90'),
      result(2, '95', {
        approved: false,
        record: [
          { id: 1, level: 'NR', category: 'M', date_end: null, approved: true },
          { id: 2, level: 'WR', category: 'M', date_end: null, approved: false },
          { id: 3, level: 'ER', category: 'M', date_end: '2020-01-01', approved: true },
        ],
      }),
    ])
    const wrapper = mountResults()
    expect(wrapper.text()).toContain('athlete_page.loading_results')
    await flushPromises()
    const tables = wrapper.findAll('table')
    expect(tables).toHaveLength(3)
    expect(tables[0]!.findAll('tbody tr')).toHaveLength(1)
    expect(tables[0]!.text()).toContain('95,0')
    expect(tables[1]!.text()).toContain('NR')
    const rows = tables[2]!.findAll('tbody tr')
    expect(rows.map((row) => row.find('a').attributes('href'))).toEqual([
      '/competitions/20',
      '/competitions/10',
    ])
    expect(rows[0]!.find('a').text()).toBe('Test competition')
    expect(tables[0]!.find('a').text()).toBe('10m competition')
    expect(tables[1]!.find('a').attributes('href')).toBe('/competitions/20')
    expect(rows[0]!.text()).toContain('results.unconfirmed')
    expect(rows[0]!.text()).toContain('10m competition')
    expect(rows[0]!.text()).toContain('10m')
    expect(rows[0]!.findAll('td').at(-1)!.text()).toContain('note NR WR')
    expect(rows[0]!.findAll('td').at(-1)!.text()).not.toContain('NR M')
    expect(rows[0]!.findAll('td').at(-1)!.text()).not.toContain('ER')
    expect(
      rows[0]!.findAll('td').find((cell) => cell.classes().includes('type-name')),
    ).toBeDefined()
    expect(
      rows[0]!.findAll('td').find((cell) => cell.classes().includes('type-abbreviation')),
    ).toBeDefined()
    expect(getAthleteResults).toHaveBeenCalledWith(1)
  })

  it('opens the competition through its link', async () => {
    getAthleteResults.mockResolvedValue([result(1, '90')])
    const wrapper = mountResults()
    await flushPromises()
    await wrapper.find('a[href="/competitions/10"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/competitions/10')
  })

  it('stretches the competition link over each row', async () => {
    getAthleteResults.mockResolvedValue([result(1, '90')])
    const wrapper = mountResults()
    await flushPromises()
    const rows = wrapper.findAll('tr.clickable-row')
    expect(rows).toHaveLength(2)
    for (const row of rows) {
      expect(row.findAll('a.row-link').map((link) => link.attributes('href'))).toEqual([
        '/competitions/10',
      ])
    }
  })

  it('sorts each table independently, including numeric and partial-record values', async () => {
    getAthleteResults.mockResolvedValue([
      result(1, '9', {
        category: 'A',
        record: [{ id: 1, level: 'NR', category: 'A', date_end: null, partial_result: 4 }],
        partial: [{ id: 4, type: { name: 'Prone' }, value: '12', decimals: 0 }],
      }),
      result(2, '100', {
        category: 'B',
        record: [{ id: 2, level: 'AR', category: 'B', date_end: null, partial_result: null }],
      }),
    ])
    const wrapper = mountResults()
    await flushPromises()
    const [best, records, results] = wrapper.findAll('table')
    await best!.findAll('th button')[2]!.trigger('click')
    expect(best!.findAll('tbody tr').map((row) => row.find('a').attributes('href'))).toEqual([
      '/competitions/10',
      '/competitions/20',
    ])
    await best!.findAll('th button')[2]!.trigger('click')
    expect(best!.find('th[aria-sort="descending"]').text()).toContain('stats.result')
    expect(best!.find('tbody tr a').attributes('href')).toBe('/competitions/20')
    await records!.findAll('th button')[3]!.trigger('click')
    expect(records!.find('tbody tr a').attributes('href')).toBe('/competitions/10')
    await results!.findAll('th button')[7]!.trigger('click')
    expect(results!.find('tbody tr a').attributes('href')).toBe('/competitions/10')
    expect(best!.find('th[aria-sort="descending"]').text()).toContain('stats.result')
    expect(results!.find('th[aria-sort="ascending"]').text()).toContain('stats.result')
    for (const table of [best!, records!, results!]) {
      for (const button of table.findAll('th button')) {
        await button.trigger('click')
        expect(table.findAll('th[aria-sort]')).toHaveLength(1)
      }
    }
  })

  it('omits the records table when there are none', async () => {
    getAthleteResults.mockResolvedValue([result(1, '90')])
    const wrapper = mountResults()
    await flushPromises()
    expect(wrapper.findAll('table')).toHaveLength(2)
  })

  it('shows the empty state', async () => {
    getAthleteResults.mockResolvedValue([])
    const wrapper = mountResults()
    await flushPromises()
    expect(wrapper.text()).toContain('athlete_page.no_results')
  })

  it('shows an error and retries', async () => {
    getAthleteResults.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce([result(1, '1')])
    const wrapper = mountResults()
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.findAll('table').length).toBeGreaterThan(0)
  })

  it('reloads on athlete or locale change and ignores stale responses', async () => {
    const resolvers: ((value: AthleteResult[]) => void)[] = []
    getAthleteResults.mockImplementation(
      () => new Promise<AthleteResult[]>((resolve) => resolvers.push(resolve)),
    )
    const wrapper = mountResults()
    await wrapper.setProps({ athleteId: 2 })
    resolvers[1]!([result(2, '77')])
    await flushPromises()
    resolvers[0]!([result(1, '11')])
    await flushPromises()
    expect(wrapper.text()).toContain('77,0')
    expect(wrapper.text()).not.toContain('11,0')
    mockLocale.value = 'fi'
    await flushPromises()
    expect(getAthleteResults).toHaveBeenCalledTimes(3)
  })
})
