import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { PohjolanMaljaRow } from '@/services/kiti/statistics'
import { mountWithDefaults } from '../support/mount'

const { getPohjolanMalja } = vi.hoisted(() => ({ getPohjolanMalja: vi.fn() }))
vi.mock('@/services/kiti/statistics', () => ({ getPohjolanMalja }))
import StatisticsPohjolanMalja from '@/pages/StatisticsPohjolanMalja.vue'

const year = new Date().getFullYear()

async function mountPage(path = '/statistics/malja') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/statistics', name: 'statistics', component: {} },
      { path: '/statistics/malja', name: 'statistics-malja', component: StatisticsPohjolanMalja },
    ],
  })
  await router.push(path)
  const wrapper = mountWithDefaults(StatisticsPohjolanMalja, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

enableAutoUnmount(afterEach)
describe('StatisticsPohjolanMalja', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    getPohjolanMalja.mockResolvedValue([
      { organization: { id: 1, name: 'Club', abbreviation: 'CL' }, value: 15 },
    ])
  })

  it('shows points for the current year and switches years', async () => {
    const { wrapper, router } = await mountPage()
    expect(getPohjolanMalja).toHaveBeenCalledWith(year)
    expect(wrapper.get('tbody').text()).toContain('Club')
    expect(wrapper.get('tbody').text()).toContain('15')

    await wrapper.get('button[aria-pressed="false"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.year).toBe('2020')
    expect(getPohjolanMalja).toHaveBeenLastCalledWith(2020)
  })

  it('ignores an invalid year in the address', async () => {
    await mountPage('/statistics/malja?year=1900')
    expect(getPohjolanMalja).toHaveBeenCalledWith(year)
  })

  it('shows an empty state', async () => {
    getPohjolanMalja.mockResolvedValue([])
    const { wrapper } = await mountPage()
    expect(wrapper.text()).toContain('stats.malja_empty')
  })

  it('shows an error with retry', async () => {
    getPohjolanMalja.mockRejectedValueOnce(new Error('403'))
    const { wrapper } = await mountPage()
    expect(wrapper.get('[role="alert"]').text()).toContain('stats.malja_error')
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('tbody').exists()).toBe(true)
  })

  it('shows loading and ignores an older response after changing years', async () => {
    let resolveOlder!: (rows: PohjolanMaljaRow[]) => void
    const older = new Promise<PohjolanMaljaRow[]>((resolve) => {
      resolveOlder = resolve
    })
    getPohjolanMalja
      .mockReturnValueOnce(older)
      .mockResolvedValueOnce([
        { organization: { id: 2, name: 'Newer club', abbreviation: 'NEW' }, value: 7 },
      ])
    const { wrapper } = await mountPage()
    expect(wrapper.text()).toContain('stats.malja_loading')
    expect(wrapper.attributes('aria-busy')).toBe('true')

    await wrapper.get('button[aria-pressed="false"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('tbody').text()).toContain('Newer club')

    resolveOlder([{ organization: { id: 1, name: 'Older club', abbreviation: 'OLD' }, value: 1 }])
    await flushPromises()
    expect(wrapper.get('tbody').text()).toContain('Newer club')
    expect(wrapper.get('tbody').text()).not.toContain('Older club')
  })
})
