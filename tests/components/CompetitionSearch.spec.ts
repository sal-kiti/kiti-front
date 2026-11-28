import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeCompetition } from '../fixtures/competitions'
import { mountWithDefaults } from '../support/mount'

const route = reactive<{ query: Record<string, string> }>({ query: {} })
const { getCompetitions } = vi.hoisted(() => ({ getCompetitions: vi.fn() }))
const push = vi.fn(async (location: { query?: Record<string, string> }) => {
  if (location.query) route.query = location.query
})
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push }) }))
vi.mock('@/services/kiti/competitions', () => ({ getCompetitions }))
import CompetitionSearch from '@/pages/CompetitionSearch.vue'

enableAutoUnmount(afterEach)

function mountPage() {
  return mountWithDefaults(CompetitionSearch, {
    global: {
      stubs: { RouterLink: { name: 'RouterLink', props: ['to'], template: '<a><slot /></a>' } },
    },
  })
}

describe('CompetitionSearch', () => {
  beforeEach(() => {
    route.query = {}
    vi.resetAllMocks()
    getCompetitions.mockResolvedValue({ count: 1, results: [fakeCompetition] })
  })

  it('waits for submission, restores the search from the route and shows results', async () => {
    const wrapper = mountPage()
    expect(wrapper.text()).toContain('competition.search_prompt')
    expect(getCompetitions).not.toHaveBeenCalled()
    await wrapper.find('input').setValue('test')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(push).toHaveBeenCalledWith({
      name: 'competition-search',
      query: { search: 'test', load: '1' },
    })
    expect(getCompetitions).toHaveBeenCalledWith({
      limit: 25,
      page: 1,
      search: 'test',
      until: new Date().toISOString().slice(0, 10),
    })
    expect(wrapper.text()).toContain('Test competition')
  })

  it('displays competition information with only a competition detail link', async () => {
    route.query = { load: '1' }
    const wrapper = mountPage()
    await flushPromises()
    const table = wrapper.get('table')
    expect(table.text()).toContain('date')
    expect(table.text()).toContain('competition.type')
    expect(table.text()).toContain('competition.level')
    expect(table.text()).toContain('organizer')
    const row = table.get('tbody tr')
    expect(row.text()).toContain('2024-01-01 - 2024-01-02')
    expect(row.text()).toContain('Test competition')
    expect(row.text()).toContain('10m competition')
    expect(row.text()).toContain('Test Event')
    expect(row.text()).toContain('Open')
    expect(row.text()).toContain('Test Organization')
    const links = row.findAllComponents({ name: 'RouterLink' })
    expect(links).toHaveLength(1)
    expect(links[0]?.props('to')).toEqual({ name: 'competition-details', params: { id: 1 } })
  })

  it('renders every returned row even when a page has more than five competitions', async () => {
    route.query = { load: '1' }
    getCompetitions.mockResolvedValue({
      count: 8,
      results: Array.from({ length: 8 }, (_, index) => ({ ...fakeCompetition, id: index + 1 })),
    })
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.findAll('tbody tr')).toHaveLength(8)
  })

  it('navigates from a result row without intercepting the competition link', async () => {
    route.query = { load: '1' }
    getCompetitions.mockResolvedValue({
      count: 2,
      results: [fakeCompetition, { ...fakeCompetition, id: 2 }],
    })
    const wrapper = mountPage()
    await flushPromises()
    const rows = wrapper.findAll('tbody tr')
    await rows[1]!.find('td').trigger('click')
    expect(push).toHaveBeenCalledOnce()
    expect(push).toHaveBeenCalledWith({ name: 'competition-details', params: { id: 2 } })
    push.mockClear()
    await rows[0]!.get('a').trigger('click')
    expect(push).not.toHaveBeenCalled()
  })

  it('restores date and future filters and pages through results', async () => {
    route.query = { load: '1', start: '2024-01-01', end: '2024-12-31', future: '1' }
    getCompetitions.mockResolvedValue({ count: 26, results: [fakeCompetition] })
    const wrapper = mountPage()
    await flushPromises()
    expect(getCompetitions).toHaveBeenCalledWith({
      limit: 25,
      page: 1,
      start: '2024-01-01',
      end: '2024-12-31',
    })
    await wrapper.findAll('button').at(-1)!.trigger('click')
    await flushPromises()
    expect(getCompetitions).toHaveBeenLastCalledWith({
      limit: 25,
      page: 2,
      start: '2024-01-01',
      end: '2024-12-31',
    })
  })

  it('surfaces errors and retries without losing the search', async () => {
    route.query = { load: '1', search: 'test' }
    getCompetitions.mockRejectedValueOnce(new Error('403'))
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('error_loading')
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Test competition')
  })

  it('surfaces a navigation failure instead of silently discarding the search', async () => {
    push.mockRejectedValueOnce(new Error('navigation failed'))
    const wrapper = mountPage()
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('error_loading')
    expect(getCompetitions).not.toHaveBeenCalled()
  })

  it('does not silently ignore unsupported saved filters', async () => {
    route.query = { load: '1', sport: '1' }
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('competition.unsupported_query')
    expect(getCompetitions).not.toHaveBeenCalled()
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(getCompetitions).toHaveBeenCalledOnce()
  })

  it('discards stale responses and displays the empty state', async () => {
    let resolve!: (value: { count: number; results: (typeof fakeCompetition)[] }) => void
    route.query = { load: '1', search: 'old' }
    getCompetitions.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    getCompetitions.mockResolvedValueOnce({ count: 0, results: [] })
    const wrapper = mountPage()
    route.query = { load: '1', search: 'new' }
    await flushPromises()
    resolve({ count: 1, results: [fakeCompetition] })
    await flushPromises()
    expect(wrapper.text()).toContain('competition.empty')
    expect(wrapper.text()).not.toContain('Test competition')
  })
})
