import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import { fakeEvent } from '../fixtures/events'
import { resetStoreMock, setMockUser } from '../support/stores'
import { authenticatedUser } from '../fixtures/users'

const { getEvent, patchEvent, getOrganizations } = vi.hoisted(() => ({
  getEvent: vi.fn(),
  patchEvent: vi.fn(),
  getOrganizations: vi.fn(),
}))
vi.mock('@/services/kiti/events', () => ({ default: { getEvent, patchEvent } }))
vi.mock('@/services/kiti/info', () => ({ getManagedOrganizations: getOrganizations }))
import EventEdit from '@/pages/EventEdit.vue'

const current = { ...fakeEvent, permissions: { update: true } }
const failure = (status: number, data: unknown = {}) =>
  new AxiosError('request failed', undefined, undefined, undefined, {
    status,
    data,
    statusText: '',
    headers: {},
    config: { headers: {} },
  } as never)

async function mountPage(id = '42') {
  const router = createRouter({
    history: createMemoryHistory('/new/'),
    routes: [
      { path: '/events/:id/edit', component: EventEdit },
      { path: '/events/:id', name: 'event-details', component: { template: '<div />' } },
    ],
  })
  await router.push(`/events/${id}/edit`)
  const wrapper = mountWithDefaults(EventEdit, { global: { plugins: [router] } })
  return { wrapper, router }
}

enableAutoUnmount(afterEach)
describe('EventEdit', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    resetStoreMock()
    setMockUser(authenticatedUser)
    getEvent.mockResolvedValue({ data: current })
    getOrganizations.mockResolvedValue([])
    patchEvent.mockResolvedValue({ data: current })
  })

  it('loads the event and keeps its organizer available to sport managers', async () => {
    const { wrapper } = await mountPage()
    expect(wrapper.text()).toContain('event.loading_detail')
    await flushPromises()
    expect(wrapper.find('select').text()).toContain('Test Organization')
    expect((wrapper.find('input[maxlength="255"]').element as HTMLInputElement).value).toBe(
      'Test Event',
    )
  })

  it('saves editable details without modifying status or agreement', async () => {
    const { wrapper, router } = await mountPage()
    await flushPromises()
    await wrapper.find('input[maxlength="255"]').setValue('Updated event')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(patchEvent).toHaveBeenCalledWith(
      42,
      expect.objectContaining({
        id: 42,
        name: 'Updated event',
        organization: 1,
        date_start: current.date_start,
      }),
    )
    const sent = patchEvent.mock.calls[0]![1]
    expect(sent).not.toHaveProperty('approved')
    expect(sent).not.toHaveProperty('public')
    expect(sent).not.toHaveProperty('toc_agreement')
    expect(router.currentRoute.value.path).toBe('/events/42')
  })

  it('blocks invalid date order before saving', async () => {
    const { wrapper } = await mountPage()
    await flushPromises()
    await wrapper.findAll('input[type="date"]')[1]!.setValue('2020-01-01')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.find('[role="alert"]').text()).toContain('event.date_order_error')
    expect(patchEvent).not.toHaveBeenCalled()
  })

  it('displays validation and permission errors without losing edits', async () => {
    patchEvent
      .mockRejectedValueOnce(failure(400, { name: ['Invalid name'] }))
      .mockRejectedValueOnce(failure(403))
    const { wrapper } = await mountPage()
    await flushPromises()
    const name = wrapper.find('input[maxlength="255"]')
    await name.setValue('Changed')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('Invalid name')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('event.denied')
    expect((name.element as HTMLInputElement).value).toBe('Changed')
  })

  it('blocks users without update permission and handles missing events and retry', async () => {
    getEvent.mockResolvedValueOnce({ data: { ...current, permissions: { update: false } } })
    const denied = await mountPage()
    await flushPromises()
    expect(denied.wrapper.text()).toContain('event.denied')
    expect(denied.wrapper.find('form').exists()).toBe(false)
    expect(getOrganizations).not.toHaveBeenCalled()
    const invalid = await mountPage('bad')
    expect(invalid.wrapper.text()).toContain('error_404')
    getEvent.mockRejectedValueOnce(failure(404))
    const missing = await mountPage('99')
    await flushPromises()
    expect(missing.wrapper.text()).toContain('error_404')
    getEvent.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: current })
    const offline = await mountPage()
    await flushPromises()
    expect(offline.wrapper.text()).toContain('error_loading')
    await offline.wrapper.find('button').trigger('click')
    await flushPromises()
    expect(offline.wrapper.find('form').exists()).toBe(true)
  })

  it('does not save while already saving and omits unavailable private fields', async () => {
    const { notes: _notes, safety_plan: _safetyPlan, ...limited } = current
    getEvent.mockResolvedValue({ data: limited })
    patchEvent.mockReturnValue(new Promise(() => {}))
    const { wrapper } = await mountPage()
    await flushPromises()
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(false)
    await wrapper.find('form').trigger('submit')
    await wrapper.find('form').trigger('submit')
    expect(patchEvent).toHaveBeenCalledTimes(1)
    expect(patchEvent.mock.calls[0]![1]).not.toHaveProperty('notes')
    expect(patchEvent.mock.calls[0]![1]).not.toHaveProperty('safety_plan')
    expect(wrapper.text()).toContain('event.saving')
  })

  it('ignores a stale event response when the route changes', async () => {
    let resolve!: (value: { data: typeof current }) => void
    getEvent.mockReturnValueOnce(new Promise((done) => (resolve = done)))
    getEvent.mockResolvedValueOnce({ data: { ...current, id: 43, name: 'New event' } })
    const { wrapper, router } = await mountPage()
    await router.push('/events/43/edit')
    await flushPromises()
    resolve({ data: current })
    await flushPromises()
    expect((wrapper.find('input[maxlength="255"]').element as HTMLInputElement).value).toBe(
      'New event',
    )
  })
})
