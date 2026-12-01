import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'
import { fakeEvent } from '../fixtures/events'
import type { components } from '@/services/kiti/schema'

const { getContacts } = vi.hoisted(() => ({ getContacts: vi.fn() }))
vi.mock('@/services/kiti/events', () => ({ default: { getEventContacts: getContacts } }))
import AthleteEventContacts from '@/components/AthleteEventContacts.vue'

const contact = (id: number, date: string): components['schemas']['EventContact'] => ({
  id,
  athlete: 7,
  event: id,
  event_info: { ...fakeEvent, id, name: `Event ${id}`, date_start: date },
  type: 'manager',
  first_name: 'Ada',
  last_name: 'Example',
  athlete_info: {
    id: 7,
    first_name: 'Ada',
    last_name: 'Example',
    organization: 1,
    organization_info: fakeEvent.organization_info,
    info: [],
  },
})

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/events/:id', name: 'event-details', component: {} }],
})
const mountContacts = () =>
  mountWithDefaults(AthleteEventContacts, {
    props: { athleteId: 7 },
    global: { plugins: [router] },
  })

enableAutoUnmount(afterEach)
describe('AthleteEventContacts', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockLocale.value = 'en'
  })

  it('loads all pages and orders event links newest first', async () => {
    getContacts
      .mockResolvedValueOnce({ count: 2, results: [contact(1, '2022-01-01')] })
      .mockResolvedValueOnce({ count: 2, results: [contact(2, '2025-01-01')] })
    const wrapper = mountContacts()
    expect(wrapper.text()).toContain('contact.loading')
    await flushPromises()
    expect(getContacts).toHaveBeenNthCalledWith(1, { athlete: 7, limit: 100, offset: 0 })
    expect(getContacts).toHaveBeenNthCalledWith(2, { athlete: 7, limit: 100, offset: 1 })
    expect(wrapper.findAll('tbody a').map((link) => link.attributes('href'))).toEqual([
      '/events/2',
      '/events/1',
    ])
    expect(wrapper.text()).toContain('contact.manager')
  })

  it('shows empty results', async () => {
    getContacts.mockResolvedValue({ count: 0, results: [] })
    const wrapper = mountContacts()
    await flushPromises()
    expect(wrapper.text()).toContain('contact.empty')
  })

  it('sorts contacts by event and exposes the sort direction', async () => {
    getContacts.mockResolvedValue({
      count: 2,
      results: [contact(1, '2022-01-01'), contact(2, '2025-01-01')],
    })
    const wrapper = mountContacts()
    await flushPromises()
    expect(wrapper.find('th[aria-sort="descending"]').text()).toContain('date')
    await wrapper.findAll('th button')[1]!.trigger('click')
    expect(wrapper.find('th[aria-sort="ascending"]').text()).toContain('Event')
    expect(wrapper.find('tbody a').text()).toBe('Event 1')
    await wrapper.findAll('th button')[1]!.trigger('click')
    expect(wrapper.find('th[aria-sort="descending"]').text()).toContain('Event')
    expect(wrapper.find('tbody a').text()).toBe('Event 2')
    await wrapper.findAll('th button')[2]!.trigger('click')
    expect(wrapper.find('th[aria-sort="ascending"]').text()).toContain('contact.type')
  })

  it('shows errors and retries without displaying partial results', async () => {
    getContacts
      .mockResolvedValueOnce({ count: 2, results: [contact(1, '2022-01-01')] })
      .mockRejectedValueOnce(new Error('403'))
      .mockResolvedValueOnce({ count: 1, results: [contact(2, '2025-01-01')] })
    const wrapper = mountContacts()
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Event 1')
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Event 2')
  })

  it('treats an incomplete page as an error', async () => {
    getContacts.mockResolvedValue({ count: 1, results: [] })
    const wrapper = mountContacts()
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  })

  it('reloads for athlete and language changes and ignores stale responses', async () => {
    let resolve!: (value: { count: number; results: ReturnType<typeof contact>[] }) => void
    getContacts.mockReturnValueOnce(new Promise((done) => (resolve = done)))
    getContacts.mockResolvedValue({ count: 0, results: [] })
    const wrapper = mountContacts()
    await wrapper.setProps({ athleteId: 8 })
    await flushPromises()
    resolve({ count: 1, results: [contact(1, '2022-01-01')] })
    await flushPromises()
    expect(wrapper.text()).not.toContain('Event 1')
    mockLocale.value = 'fi'
    await flushPromises()
    expect(getContacts).toHaveBeenLastCalledWith({ athlete: 8, limit: 100, offset: 0 })
  })
})
