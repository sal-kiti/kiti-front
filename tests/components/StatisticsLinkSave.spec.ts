import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'

const { createStatisticsLink, statisticsLinkQuery } = vi.hoisted(() => ({
  createStatisticsLink: vi.fn(),
  statisticsLinkQuery: vi.fn(() => '?sport=1&limit=25'),
}))
vi.mock('@/services/kiti/statistics', () => ({ createStatisticsLink, statisticsLinkQuery }))
import StatisticsLinkSave from '@/components/StatisticsLinkSave.vue'

async function setup() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/statistics', component: {} },
      { path: '/statistics/links/:id?', name: 'statistics-links', component: {} },
    ],
  })
  await router.push('/statistics')
  const wrapper = mountWithDefaults(StatisticsLinkSave, {
    props: { query: { sport: 1, limit: 25 } },
    global: { plugins: [router] },
  })
  const inputs = wrapper.findAll('input')
  await inputs[0]!.setValue('Name')
  await inputs[1]!.setValue('Group')
  await inputs[2]!.setValue('Description')
  await inputs[3]!.setValue('3')
  return { wrapper, router }
}

enableAutoUnmount(afterEach)
describe('StatisticsLinkSave', () => {
  beforeEach(() => vi.resetAllMocks())

  it('saves the search and opens the saved link', async () => {
    statisticsLinkQuery.mockReturnValue('?sport=1&limit=25')
    createStatisticsLink.mockResolvedValue({ id: 12 })
    const { wrapper, router } = await setup()
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(createStatisticsLink).toHaveBeenCalledWith({
      name: 'Name',
      group: 'Group',
      description: 'Description',
      highlight: 3,
      link: '?sport=1&limit=25',
    })
    expect(router.currentRoute.value.path).toBe('/statistics/links/12')
  })

  it('shows backend validation errors and permission denials', async () => {
    createStatisticsLink.mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 400, data: { name: ['Invalid name'] } },
    })
    const { wrapper } = await setup()
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('name: Invalid name')
    createStatisticsLink.mockRejectedValueOnce({ isAxiosError: true, response: { status: 403 } })
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('stats.permission_denied')
  })

  it('does not resubmit if navigation fails after saving', async () => {
    createStatisticsLink.mockResolvedValueOnce({ id: 12 })
    const { wrapper, router } = await setup()
    vi.spyOn(router, 'push').mockRejectedValueOnce(new Error('navigation failed'))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('stats.navigation_failed')
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.find('a').attributes('href')).toBe('/statistics/links/12')
    log.mockRestore()
  })
})
