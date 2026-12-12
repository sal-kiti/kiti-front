import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'

const mocks = vi.hoisted(() => ({
  getDivariSeasons: vi.fn(),
  getDivariSeasonResults: vi.fn(),
  getDivariCompetitions: vi.fn(),
  app: { editMode: false },
}))
vi.mock('@/services/kiti/divari', () => ({
  getDivariSeasons: mocks.getDivariSeasons,
  getDivariSeasonResults: mocks.getDivariSeasonResults,
  getDivariCompetitions: mocks.getDivariCompetitions,
}))
vi.mock('@/stores/app', () => ({ useAppStore: () => mocks.app }))
import DivariIndex from '@/pages/DivariIndex.vue'

enableAutoUnmount(afterEach)

describe('Divari selection', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.getDivariSeasons.mockResolvedValue([
      { id: 1, name: 'Season', date_start: '2025-01-01', date_end: '2025-12-31' },
    ])
    mocks.getDivariSeasonResults.mockResolvedValue([])
    mocks.getDivariCompetitions.mockResolvedValue([])
  })

  it('marks the active season, bow type and competitions view blue and pressed', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/divari', component: DivariIndex }],
    })
    await router.push('/divari?season=1&bow_type=compound')
    const wrapper = mountWithDefaults(DivariIndex, { global: { plugins: [router] } })
    await flushPromises()
    const button = (label: string) =>
      wrapper.findAll('button').find((item) => item.text() === label)!

    expect(button('Season').attributes('aria-pressed')).toBe('true')
    expect(button('Season').classes()).toContain('bg-primary')
    expect(button('divari.bow_types.compound').attributes('aria-pressed')).toBe('true')
    expect(button('divari.bow_types.compound').classes()).toContain('bg-primary')

    await button('divari.competitions').trigger('click')
    await flushPromises()
    expect(button('divari.competitions').attributes('aria-pressed')).toBe('true')
    expect(button('divari.competitions').classes()).toContain('bg-primary')
    expect(button('divari.bow_types.compound').attributes('aria-pressed')).toBe('false')

    await button('divari.bow_types.barebow').trigger('click')
    await flushPromises()
    expect(button('divari.bow_types.barebow').attributes('aria-pressed')).toBe('true')
    expect(button('divari.bow_types.barebow').classes()).toContain('bg-primary')
    expect(button('divari.competitions').attributes('aria-pressed')).toBe('false')
    expect(router.currentRoute.value.query).toEqual({ season: '1', bow_type: 'barebow' })
  })
})

describe('Divari season views', () => {
  const season = { id: 1, name: 'Season', date_start: '2025-01-01', date_end: '2025-12-31' }

  async function mountAt(path: string) {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/divari', component: DivariIndex },
        { path: '/divari/competition/add', name: 'divari-competition-add', component: DivariIndex },
        { path: '/divari/competition/:id', name: 'divari-competition', component: DivariIndex },
      ],
    })
    await router.push(path)
    const wrapper = mountWithDefaults(DivariIndex, { global: { plugins: [router] } })
    await flushPromises()
    return wrapper
  }

  beforeEach(() => {
    vi.resetAllMocks()
    mocks.app.editMode = false
    mocks.getDivariSeasons.mockResolvedValue([season])
    mocks.getDivariSeasonResults.mockResolvedValue([])
    mocks.getDivariCompetitions.mockResolvedValue([])
  })

  it('groups season results by division in ascending order', async () => {
    mocks.getDivariSeasonResults.mockResolvedValue([
      { id: 1, result: 1500, team: { organization: 'Club B', number: 1, division: 2 } },
      { id: 2, result: 1600, team: { organization: 'Club A', number: 2, division: 1 } },
      { id: 3, result: 1400, team: { organization: 'Club C', number: 1, division: 1 } },
    ])
    const wrapper = await mountAt('/divari')

    expect(mocks.getDivariSeasonResults).toHaveBeenCalledWith(1, 'recurve')
    expect(wrapper.findAll('h2.text-h6').map((heading) => heading.text())).toEqual([
      'divari.season',
      'divari.bow_type',
      'divari.division 1',
      'divari.division 2',
    ])
    const tables = wrapper.findAll('table')
    expect(tables[0]!.findAll('tbody tr').map((row) => row.text())).toEqual([
      'Club A 21600',
      'Club C 11400',
    ])
    expect(tables[0]!.findAll('th[scope="col"]')).toHaveLength(2)
  })

  it('lists season competitions with links and an empty state', async () => {
    mocks.getDivariCompetitions.mockResolvedValue([
      { id: 7, organization: 'Club A', date: '2025-03-01', permissions: {} },
    ])
    const wrapper = await mountAt('/divari?competitions=true')

    expect(mocks.getDivariCompetitions).toHaveBeenCalledWith('2025-01-01', '2025-12-31')
    const link = wrapper.find('a[href="/divari/competition/7"]')
    expect(link.text()).toContain('Club A')
    expect(link.text()).toContain('2025-03-01')

    mocks.getDivariCompetitions.mockResolvedValue([])
    const empty = await mountAt('/divari?competitions=true')
    expect(empty.text()).toContain('divari.no_competitions')
  })

  it('shows empty season and result states', async () => {
    expect((await mountAt('/divari')).text()).toContain('divari.no_results')

    mocks.getDivariSeasons.mockResolvedValue([])
    const wrapper = await mountAt('/divari')
    expect(wrapper.text()).toContain('divari.no_seasons')
    expect(mocks.getDivariSeasonResults).toHaveBeenCalledTimes(1)
  })

  it('shows a retryable error', async () => {
    mocks.getDivariSeasons.mockRejectedValueOnce(new Error('network'))
    const wrapper = await mountAt('/divari')
    expect(wrapper.find('[role="alert"]').text()).toContain('error_loading')

    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('divari.no_results')
  })

  it('shows an error when season results fail to load', async () => {
    mocks.getDivariSeasonResults.mockRejectedValueOnce(new Error('network'))
    const wrapper = await mountAt('/divari')
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  })

  it('offers competition creation only in edit mode', async () => {
    expect((await mountAt('/divari')).find('a[href="/divari/competition/add"]').exists()).toBe(
      false,
    )
    mocks.app.editMode = true
    expect((await mountAt('/divari')).find('a[href="/divari/competition/add"]').exists()).toBe(true)
  })
})
