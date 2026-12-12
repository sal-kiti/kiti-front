import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'

const mocks = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/boot/axios', () => ({ api: { get: mocks.get } }))
vi.mock('@/components/EventList.vue', () => ({
  default: { template: '<div>Events</div>' },
}))

import SjalHomePage from '@/pages/SjalHomePage.vue'
import StatisticsRanking from '@/pages/StatisticsRanking.vue'
import { getSjalRanking } from '@/services/kiti/statistics'

const row = {
  rank: 1,
  athlete: { id: 7, first_name: 'Aino', last_name: 'Archer', organization: 'Club' },
  result: 1200,
  competitions: 5,
}

async function setup(path: string) {
  const router = createRouter({
    history: createMemoryHistory('/new/'),
    routes: [
      { path: '/', component: SjalHomePage },
      { path: '/statistics/ranking', name: 'statistics-ranking', component: StatisticsRanking },
      { path: '/athletes/:id', name: 'athlete-details', component: {} },
    ],
  })
  await router.push(path)
  await router.isReady()
  const wrapper = mountWithDefaults(
    path.startsWith('/statistics') ? StatisticsRanking : SjalHomePage,
    {
      global: { plugins: [router] },
    },
  )
  await flushPromises()
  return { wrapper, router }
}

enableAutoUnmount(afterEach)
describe('SJAL ranking', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.get.mockResolvedValue({ data: { results: [row] } })
  })

  it('uses the rolling API for every mens and womens top five on the home page', async () => {
    const { wrapper } = await setup('/')
    expect(mocks.get).toHaveBeenCalledTimes(10)
    for (const division of ['y', 'n', 'yt', 'nt', 'yv', 'nv', 'ylb', 'nlb', 'ytr', 'ntr']) {
      expect(mocks.get).toHaveBeenCalledWith(`sjal/ranking/v2/${division}/`, {
        params: { limit: 5 },
      })
      expect(
        wrapper
          .find(`a[href="/new/statistics/ranking?division=${division}&rolling=true"]`)
          .exists(),
      ).toBe(true)
    }
    expect(wrapper.text()).toContain('Aino Archer')
  })

  it('preserves historical date exceptions and propagates errors', async () => {
    await getSjalRanking({ mode: 'historical', division: 'recurve', year: 2020 })
    expect(mocks.get).toHaveBeenLastCalledWith('sjal/ranking/recurve/', {
      params: { date_start: '2020-10-01', date_end: '2022-04-30' },
    })
    await getSjalRanking({ mode: 'historical', division: 'barebow', year: 2022 })
    expect(mocks.get).toHaveBeenLastCalledWith('sjal/ranking/barebow/', {
      params: { date_start: '2022-10-01', date_end: '2023-10-01' },
    })
    mocks.get.mockRejectedValueOnce(new Error('Forbidden'))
    await expect(getSjalRanking({ mode: 'rolling', division: 'n' })).rejects.toThrow('Forbidden')
  })

  it('renders rolling and historical deep links and responds to navigation', async () => {
    const { wrapper, router } = await setup('/statistics/ranking?division=nt&rolling=true')
    expect(mocks.get).toHaveBeenLastCalledWith('sjal/ranking/v2/nt/', { params: {} })
    expect(wrapper.text()).toContain('Aino Archer')
    const button = (label: string) =>
      wrapper.findAll('button').find((item) => item.text() === label)!
    expect(button('NT').attributes('aria-pressed')).toBe('true')
    expect(button('NT').classes()).toContain('bg-primary')
    await router.push('/statistics/ranking?division=compound&year=2021')
    await flushPromises()
    expect(button('NT').attributes('aria-pressed')).toBe('false')
    expect(button('sjal.compound').attributes('aria-pressed')).toBe('true')
    expect(button('2021 - 2022').classes()).toContain('bg-primary')
    expect(mocks.get).toHaveBeenLastCalledWith('sjal/ranking/compound/', {
      params: { date_start: '2021-10-01', date_end: '2022-09-01' },
    })
    expect(wrapper.get('a[href="/new/athletes/7"]').text()).toContain('Aino')
  })

  it('keeps a historical division selected when choosing a year afterwards', async () => {
    const { wrapper, router } = await setup('/statistics/ranking?division=barebow')
    const button = (label: string) =>
      wrapper.findAll('button').find((item) => item.text() === label)!
    expect(button('sjal.barebow').attributes('aria-pressed')).toBe('true')
    expect(button('sjal.barebow').classes()).toContain('bg-primary')
    await button('2020 - 2021').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ year: '2020', division: 'barebow' })
    expect(button('sjal.barebow').classes()).toContain('bg-primary')
    expect(button('2020 - 2021').attributes('aria-pressed')).toBe('true')
  })

  it('switches between rolling and historical selectors', async () => {
    const { wrapper, router } = await setup('/statistics/ranking')
    expect(wrapper.text()).toContain('sjal.select')
    const clickButton = async (label: string) => {
      const button = wrapper.findAll('button').find((item) => item.text() === label)
      expect(button).toBeDefined()
      await button!.trigger('click')
      await flushPromises()
    }
    await clickButton('Y')
    expect(router.currentRoute.value.query).toEqual({ division: 'y', rolling: 'true' })
    const selectedButton = (label: string) =>
      wrapper.findAll('button').find((item) => item.text() === label)!
    expect(selectedButton('Y').attributes('aria-pressed')).toBe('true')
    expect(selectedButton('Y').classes()).toContain('bg-primary')
    await clickButton('2020 - 2021')
    expect(router.currentRoute.value.query).toEqual({ year: '2020' })
    expect(selectedButton('2020 - 2021').attributes('aria-pressed')).toBe('true')
    expect(selectedButton('2020 - 2021').classes()).toContain('bg-primary')
    await clickButton('sjal.compound')
    expect(router.currentRoute.value.query).toEqual({ year: '2020', division: 'compound' })
    expect(selectedButton('sjal.compound').attributes('aria-pressed')).toBe('true')
    expect(selectedButton('sjal.compound').classes()).toContain('bg-primary')
    expect(selectedButton('2020 - 2021').classes()).toContain('bg-primary')
    expect(selectedButton('Y').attributes('aria-pressed')).toBe('false')
    expect(mocks.get).toHaveBeenLastCalledWith('sjal/ranking/compound/', {
      params: { date_start: '2020-10-01', date_end: '2022-04-30' },
    })
  })

  it('shows failure, retries and displays empty results', async () => {
    mocks.get
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ data: { results: [] } })
    const { wrapper } = await setup('/statistics/ranking?division=y&rolling=true')
    expect(wrapper.get('[role="alert"]').text()).toContain('sjal.error')
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('sjal.empty')
  })

  it('ignores a stale response after changing division', async () => {
    let resolveOld!: (value: { data: { results: (typeof row)[] } }) => void
    mocks.get.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveOld = resolve
      }),
    )
    const { wrapper, router } = await setup('/statistics/ranking?division=y&rolling=true')
    await router.push('/statistics/ranking?division=n&rolling=true')
    await flushPromises()
    resolveOld({ data: { results: [{ ...row, athlete: { ...row.athlete, first_name: 'Old' } }] } })
    await flushPromises()
    expect(wrapper.text()).toContain('Aino')
    expect(wrapper.text()).not.toContain('Old Archer')
  })
})
