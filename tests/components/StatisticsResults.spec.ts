import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'
import { fakeCompetition } from '../fixtures/competitions'
import type { StatisticsPage, StatisticsResult } from '@/services/kiti/statistics'

const { getStatistics } = vi.hoisted(() => ({ getStatistics: vi.fn() }))
vi.mock('@/services/kiti/statistics', () => ({ getStatistics }))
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
    expect(wrapper.find('a[href="/competitions/1"]').text()).toBe('Test competition')
    expect(wrapper.find('a[href="/athletes/1"]').text()).toBe('Ada Example')
    expect(getStatistics).toHaveBeenCalledWith({ sport: 1, limit: 2, page: 1 })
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

  it('opens the competition, or the athlete for grouped rows, when a row is clicked', async () => {
    const push = vi.spyOn(router, 'push').mockResolvedValue(undefined)
    getStatistics.mockResolvedValue(pageOf([row(1, '100')]))
    const wrapper = mountResults()
    await flushPromises()
    await wrapper.find('tbody tr').trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'competition-details', params: { id: 1 } })
    getStatistics.mockResolvedValue(
      pageOf([{ id: 1, athlete, result: '300' } as unknown as StatisticsResult]),
    )
    const grouped = mountResults({ sport: 1, limit: 2, group_results: 3 })
    await flushPromises()
    await grouped.find('tbody tr').trigger('click')
    expect(push).toHaveBeenLastCalledWith({
      name: 'athlete-details',
      params: { id: athlete.id },
    })
    push.mockRestore()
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
