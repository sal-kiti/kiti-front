import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'

const mocks = vi.hoisted(() => ({
  getDivariSeasons: vi.fn(),
  getDivariSeasonResults: vi.fn(),
  getDivariCompetitions: vi.fn(),
}))
vi.mock('@/services/kiti/divari', () => mocks)
vi.mock('@/stores/app', () => ({ useAppStore: () => ({ editMode: false }) }))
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
    expect(button('compound').attributes('aria-pressed')).toBe('true')
    expect(button('compound').classes()).toContain('bg-primary')

    await button('divari.competitions').trigger('click')
    await flushPromises()
    expect(button('divari.competitions').attributes('aria-pressed')).toBe('true')
    expect(button('divari.competitions').classes()).toContain('bg-primary')
    expect(button('compound').attributes('aria-pressed')).toBe('false')

    await button('barebow').trigger('click')
    await flushPromises()
    expect(button('barebow').attributes('aria-pressed')).toBe('true')
    expect(button('barebow').classes()).toContain('bg-primary')
    expect(button('divari.competitions').attributes('aria-pressed')).toBe('false')
    expect(router.currentRoute.value.query).toEqual({ season: '1', bow_type: 'barebow' })
  })
})
