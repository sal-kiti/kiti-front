import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { fakeCompetition as competition } from '../fixtures/competitions'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'

const { getCompetitions } = vi.hoisted(() => ({ getCompetitions: vi.fn() }))
const mockRouterPush = vi.fn()
vi.mock('@/services/kiti/competitions', () => ({ getCompetitions }))
import CompetitionList from '@/components/CompetitionList.vue'

enableAutoUnmount(afterEach)

function mountComponent() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/competitions/:id',
        name: 'competition-details',
        component: { template: '<div />' },
      },
    ],
  })
  vi.spyOn(router, 'push').mockImplementation((to) => {
    mockRouterPush(to)
    return Promise.resolve()
  })
  return mountWithDefaults(CompetitionList, {
    props: { eventId: 42, revision: 0 },
    global: { plugins: [router] },
  })
}

describe('CompetitionList', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockLocale.value = 'en'
    getCompetitions.mockResolvedValue({ count: 1, results: [competition] })
  })

  it('fetches the event competitions and shows their dates and translated headers', async () => {
    const wrapper = mountComponent()
    await flushPromises()
    expect(getCompetitions).toHaveBeenCalledWith({ event: 42, limit: 100, page: 1 })
    expect(wrapper.text()).toContain('10m competition')
    expect(wrapper.text()).toContain('Open')
    expect(wrapper.text()).toContain('2024-01-01 - 2024-01-02')
    mockLocale.value = 'fi'
    await flushPromises()
    expect(wrapper.text()).toContain('Päivämäärä')
    expect(wrapper.text()).toContain('Luokitus')
    mockLocale.value = 'en'
  })

  it('displays loading and empty states', async () => {
    let resolve!: (value: { count: number; results: [] }) => void
    getCompetitions.mockReturnValue(
      new Promise((done) => {
        resolve = done
      }),
    )
    const wrapper = mountComponent()
    expect(wrapper.text()).toContain('competition.loading')
    resolve({ count: 0, results: [] })
    await flushPromises()
    expect(wrapper.text()).toContain('competition.empty')
  })

  it('shows an error and retries failed requests', async () => {
    getCompetitions.mockRejectedValueOnce(new Error('403'))
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('10m competition')
  })

  it('paginates and reloads the first page after an event update', async () => {
    getCompetitions.mockResolvedValue({ count: 101, results: [competition] })
    const wrapper = mountComponent()
    await flushPromises()
    await wrapper.findAll('button')[1]!.trigger('click')
    await flushPromises()
    expect(getCompetitions).toHaveBeenLastCalledWith({ event: 42, limit: 100, page: 2 })
    await wrapper.setProps({ revision: 1 })
    await flushPromises()
    expect(getCompetitions).toHaveBeenLastCalledWith({ event: 42, limit: 100, page: 1 })
  })

  it('renders every competition returned on a page', async () => {
    getCompetitions.mockResolvedValue({
      count: 10,
      results: Array.from({ length: 10 }, (_, index) => ({ ...competition, id: index + 1 })),
    })
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.findAll('tbody tr')).toHaveLength(10)
  })

  it('opens the selected competition when a row is clicked without duplicating link navigation', async () => {
    getCompetitions.mockResolvedValue({
      count: 2,
      results: [competition, { ...competition, id: 2 }],
    })
    const wrapper = mountComponent()
    await flushPromises()
    const rows = wrapper.findAll('tbody tr')
    await rows[1]!.find('td').trigger('click')
    expect(mockRouterPush).toHaveBeenCalledOnce()
    expect(mockRouterPush).toHaveBeenCalledWith({
      name: 'competition-details',
      params: { id: 2 },
    })
    mockRouterPush.mockClear()
    await rows[0]!.get('a').trigger('click')
    expect(mockRouterPush).toHaveBeenCalledOnce()
    expect(mockRouterPush).toHaveBeenCalledWith({
      name: 'competition-details',
      params: { id: 1 },
    })
  })

  it('provides complete mobile details with translated date and level labels', async () => {
    const wrapper = mountComponent()
    await flushPromises()
    const mobileDate = wrapper.get('.competition-mobile-date')
    const mobileLevel = wrapper.get('.competition-mobile-level')
    expect(mobileDate.text()).toContain('date:')
    expect(mobileDate.text()).toContain('2024-01-01 - 2024-01-02')
    expect(mobileLevel.text()).toContain('competition.level: Open')
    expect(wrapper.get('.competition-type').text()).toContain('10m competition')
    mockLocale.value = 'fi'
    await flushPromises()
    expect(wrapper.get('.competition-mobile-date').text()).toContain('Päivämäärä:')
    expect(wrapper.get('.competition-mobile-level').text()).toContain('Luokitus: Open')
    mockLocale.value = 'en'
  })

  it('reloads the current page when language changes', async () => {
    getCompetitions.mockResolvedValue({ count: 101, results: [competition] })
    const wrapper = mountComponent()
    await flushPromises()
    await wrapper.findAll('button')[1]!.trigger('click')
    await flushPromises()
    getCompetitions.mockResolvedValueOnce({
      count: 101,
      results: [{ ...competition, type_info: { ...competition.type_info, name: 'Kivääri' } }],
    })
    mockLocale.value = 'fi'
    await flushPromises()
    expect(getCompetitions).toHaveBeenLastCalledWith({ event: 42, limit: 100, page: 2 })
    expect(wrapper.text()).toContain('Kivääri')
    wrapper.unmount()
    mockLocale.value = 'en'
  })

  it('ignores a stale response after changing events', async () => {
    let resolve!: (value: { count: number; results: (typeof competition)[] }) => void
    getCompetitions.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    getCompetitions.mockResolvedValueOnce({ count: 0, results: [] })
    const wrapper = mountComponent()
    await wrapper.setProps({ eventId: 43 })
    await flushPromises()
    resolve({ count: 1, results: [competition] })
    await flushPromises()
    expect(wrapper.text()).not.toContain('10m competition')
    expect(wrapper.text()).toContain('competition.empty')
  })
})
