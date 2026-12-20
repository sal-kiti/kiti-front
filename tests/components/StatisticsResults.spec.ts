import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'
import { fakeCompetition } from '../fixtures/competitions'
import type { StatisticsPage, StatisticsResult } from '@/services/kiti/statistics'

const { getStatistics, getSavedStatistics } = vi.hoisted(() => ({
  getStatistics: vi.fn(),
  getSavedStatistics: vi.fn(),
}))
vi.mock('@/services/kiti/statistics', () => ({ getStatistics, getSavedStatistics }))
import StatisticsResults from '@/components/StatisticsResults.vue'

const athlete = {
  id: 1,
  first_name: 'Ada',
  last_name: 'Example',
  organization_info: { abbreviation: 'ABC' },
}
const row = (id: number, result: string, extra: Partial<StatisticsResult> = {}) =>
  ({
    id,
    result,
    decimals: 1,
    athlete,
    organization: 'ABC',
    category: 'W',
    competition: fakeCompetition,
    ...extra,
  }) as unknown as StatisticsResult
const pageOf = (results: StatisticsResult[], count = results.length): StatisticsPage => ({
  count,
  page: 1,
  limit: 2,
  num_page: 1,
  results,
})

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/competitions/:id', name: 'competition-details', component: {} },
    { path: '/athletes/:id', name: 'athlete-details', component: {} },
  ],
})
const mountResults = (query: Record<string, unknown> = { sport: 1, limit: 2 }) =>
  mountWithDefaults(StatisticsResults, {
    props: { query },
    global: { plugins: [router] },
  })

enableAutoUnmount(afterEach)
describe('StatisticsResults', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockLocale.value = 'en'
  })

  it('shows ranks with ties, competition links and loading state', async () => {
    getStatistics.mockResolvedValue(pageOf([row(1, '100.5'), row(2, '100.5'), row(3, '90')]))
    const wrapper = mountResults()
    expect(wrapper.text()).toContain('stats.loading')
    await flushPromises()
    const cells = wrapper.findAll('tbody tr').map((tr) => tr.find('td').text())
    expect(cells).toEqual(['1', '', '3'])
    expect(wrapper.text()).toContain('100,5')
    expect(wrapper.find('a[href="/competitions/1"]').text()).toBe('1')
    expect(wrapper.find('a[href="/competitions/1"]').attributes('aria-label')).toBe(
      'Test competition',
    )
    expect(wrapper.find('a[href="/athletes/1"]').text()).toBe('Ada Example')
    expect(getStatistics).toHaveBeenCalledWith({ sport: 1, limit: 2, page: 1 })
  })

  it('runs saved queries and highlights the entire result row', async () => {
    getSavedStatistics.mockResolvedValue(pageOf([row(1, '100'), row(2, '90')]))
    const wrapper = mountWithDefaults(StatisticsResults, {
      props: {
        query: { savedLink: '?sport=1&group_results=2' },
        title: 'Saved',
        description: 'Description',
        highlight: 1,
      },
      global: { plugins: [router] },
    })
    await flushPromises()
    expect(getSavedStatistics).toHaveBeenCalledWith('?sport=1&group_results=2', 1)
    expect(wrapper.text()).toContain('Saved')
    expect(wrapper.text()).toContain('Description')
    const rows = wrapper.findAll('tbody tr')
    expect(rows[0]!.classes()).toContain('highlighted-row')
    expect(rows[0]!.text()).toContain('stats.highlighted')
    expect(rows[0]!.text()).toContain('100,0')
    expect(rows[1]!.classes()).not.toContain('highlighted-row')
    expect(wrapper.text()).toContain('(50,000)')
  })

  it('highlights tied scores independently and respects the threshold across pages', async () => {
    getSavedStatistics
      .mockResolvedValueOnce(pageOf([row(1, '100'), row(2, '100')], 4))
      .mockResolvedValueOnce(pageOf([row(3, '90'), row(4, '80')], 4))
    const wrapper = mountWithDefaults(StatisticsResults, {
      props: { query: { savedLink: '?sport=1' }, highlight: 3 },
      global: { plugins: [router] },
    })
    await flushPromises()
    expect(wrapper.findAll('tr.highlighted-row')).toHaveLength(2)
    await wrapper
      .findAll('.q-btn')
      .find((b) => b.text() === 'stats.next')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.findAll('tr.highlighted-row')).toHaveLength(1)
    expect(wrapper.find('tr.highlighted-row').text()).toContain('90,0')
    await wrapper.setProps({ highlight: null })
    expect(wrapper.findAll('tr.highlighted-row')).toHaveLength(0)
    await wrapper.setProps({ highlight: 0 })
    expect(wrapper.findAll('tr.highlighted-row')).toHaveLength(0)
  })
  it('shows teams and members', async () => {
    getStatistics.mockResolvedValue(
      pageOf([
        row(1, '300', {
          athlete: null,
          last_name: 'Team A',
          team_members: [{ id: 5, first_name: 'Lee', last_name: 'Roe' }],
        }),
      ]),
    )
    const wrapper = mountResults()
    await flushPromises()
    expect(wrapper.text()).toContain('stats.team: Team A')
    expect(wrapper.find('a[href="/athletes/5"]').text()).toBe('Lee Roe')
  })

  it('shows grouped results with the club and average', async () => {
    getStatistics.mockResolvedValue(
      pageOf([{ id: 1, athlete, result: '300' } as unknown as StatisticsResult]),
    )
    const wrapper = mountResults({ sport: 1, limit: 2, group_results: 3 })
    await flushPromises()
    expect(wrapper.text()).toContain('ABC')
    expect(wrapper.text()).toContain('(100,000)')
    expect(wrapper.find('a[href^="/competitions"]').exists()).toBe(false)
  })

  it('shows grouped results for an athlete without an organization', async () => {
    const unaffiliated = { ...athlete, id: 2, first_name: 'Bea', organization_info: null }
    getStatistics.mockResolvedValue(
      pageOf([
        { id: 1, athlete, result: '300' },
        { id: 2, athlete: unaffiliated, result: '270' },
      ] as unknown as StatisticsResult[]),
    )
    const wrapper = mountResults({ sport: 1, limit: 2, group_results: 3 })
    await flushPromises()

    expect(wrapper.text()).toContain('Bea Example')
    expect(wrapper.text()).toContain('(90,000)')
  })

  it('opens competitions and athletes through their links', async () => {
    const push = vi.spyOn(router, 'push').mockResolvedValue(undefined)
    getStatistics.mockResolvedValue(pageOf([row(1, '100')]))
    const wrapper = mountResults()
    await flushPromises()
    await wrapper.find('a[href="/competitions/1"]').trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'competition-details', params: { id: 1 } })
    getStatistics.mockResolvedValue(
      pageOf([{ id: 1, athlete, result: '300' } as unknown as StatisticsResult]),
    )
    const grouped = mountResults({ sport: 1, limit: 2, group_results: 3 })
    await flushPromises()
    await grouped.find('a[href="/athletes/1"]').trigger('click')
    expect(push).toHaveBeenLastCalledWith({
      name: 'athlete-details',
      params: { id: athlete.id },
    })
    push.mockRestore()
  })

  it('stretches the competition link, or else the athlete link, over the row', async () => {
    getStatistics.mockResolvedValue(pageOf([row(1, '100')]))
    const wrapper = mountResults()
    await flushPromises()
    expect(wrapper.findAll('tr.clickable-row a.row-link').map((a) => a.attributes('href'))).toEqual(
      ['/competitions/1'],
    )

    getStatistics.mockResolvedValue(
      pageOf([
        { id: 1, athlete, result: '300' },
        { id: 2, athlete: null, last_name: 'Team A', result: '200' },
      ] as unknown as StatisticsResult[]),
    )
    const grouped = mountResults({ sport: 1, limit: 2, group_results: 3 })
    await flushPromises()
    const rows = grouped.findAll('tbody tr')
    expect(rows[0]!.classes()).toContain('clickable-row')
    expect(rows[0]!.findAll('a.row-link').map((a) => a.attributes('href'))).toEqual([
      `/athletes/${athlete.id}`,
    ])
    expect(rows[1]!.classes()).not.toContain('clickable-row')
    expect(rows[1]!.find('a.row-link').exists()).toBe(false)
  })

  it('shows the empty state', async () => {
    getStatistics.mockResolvedValue(pageOf([]))
    const wrapper = mountResults()
    await flushPromises()
    expect(wrapper.text()).toContain('stats.empty')
  })

  it('shows an error and retries', async () => {
    getStatistics.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(pageOf([row(1, '1')]))
    const wrapper = mountResults()
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.find('tbody tr').exists()).toBe(true)
  })

  it('paginates and reloads from page one when the query or locale changes', async () => {
    getStatistics.mockResolvedValue(pageOf([row(1, '2'), row(2, '1')], 5))
    const wrapper = mountResults()
    await flushPromises()
    expect(wrapper.text()).toContain('stats.page')
    const buttons = wrapper.findAll('.q-btn')
    const next = buttons.find((b) => b.text() === 'stats.next')!
    await next.trigger('click')
    await flushPromises()
    expect(getStatistics).toHaveBeenLastCalledWith({ sport: 1, limit: 2, page: 2 })
    expect(wrapper.findAll('tbody tr').map((tr) => tr.find('td').text())[0]).toBe('3')
    await wrapper
      .findAll('.q-btn')
      .find((b) => b.text() === 'stats.previous')!
      .trigger('click')
    await flushPromises()
    expect(getStatistics).toHaveBeenLastCalledWith({ sport: 1, limit: 2, page: 1 })

    await wrapper.setProps({ query: { sport: 2, limit: 2 } })
    expect(getStatistics).toHaveBeenLastCalledWith({ sport: 2, limit: 2, page: 1 })
    mockLocale.value = 'fi'
    await flushPromises()
    expect(getStatistics).toHaveBeenCalledTimes(5)
  })

  it('ignores stale responses', async () => {
    const resolvers: ((value: StatisticsPage) => void)[] = []
    getStatistics.mockImplementation(
      () => new Promise<StatisticsPage>((resolve) => resolvers.push(resolve)),
    )
    const wrapper = mountResults()
    await wrapper.setProps({ query: { sport: 2, limit: 2 } })
    resolvers[1]!(pageOf([row(2, '5')]))
    await flushPromises()
    resolvers[0]!(pageOf([row(1, '9')]))
    await flushPromises()
    expect(wrapper.text()).toContain('5')
    expect(wrapper.text()).not.toContain('9.0')
  })
})
