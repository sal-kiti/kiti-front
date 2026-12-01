import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import { fakeEvent } from '../fixtures/events'
import { resetStoreMock, setMockUser } from '../support/stores'
import { authenticatedUser } from '../fixtures/users'

const { getEvent, patchEvent, createEvent, getOrganizations } = vi.hoisted(() => ({
  getEvent: vi.fn(),
  patchEvent: vi.fn(),
  createEvent: vi.fn(),
  getOrganizations: vi.fn(),
}))
vi.mock('@/services/kiti/events', () => ({ default: { getEvent, patchEvent, createEvent } }))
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
      { path: '/events', component: { template: '<div />' } },
      { path: '/events/:id/edit', component: EventEdit },
      { path: '/events/create', name: 'event-create', component: EventEdit },
      { path: '/events/:id', name: 'event-details', component: { template: '<div />' } },
    ],
  })
  await router.push(id === 'create' ? '/events/create' : `/events/${id}/edit`)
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
    createEvent.mockResolvedValue({ data: current })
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

  it('creates an event for a selected managed organization without changing its status', async () => {
    getOrganizations.mockResolvedValue([current.organization_info])
    const { wrapper, router } = await mountPage('create')
    await flushPromises()
    expect(getEvent).not.toHaveBeenCalled()
    await wrapper.find('select').setValue('1')
    await wrapper.findAll('input[maxlength="255"]')[0]!.setValue('New event')
    await wrapper.findAll('input[maxlength="255"]')[1]!.setValue('Helsinki')
    await wrapper.findAll('input[type="date"]')[0]!.setValue('2026-03-01')
    await wrapper.findAll('input[type="date"]')[1]!.setValue('2026-03-02')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        organization: 1,
        name: 'New event',
        location: 'Helsinki',
        toc_agreement: true,
      }),
    )
    expect(createEvent.mock.calls[0]![0]).not.toHaveProperty('approved')
    expect(createEvent.mock.calls[0]![0]).not.toHaveProperty('public')
    expect(router.currentRoute.value.path).toBe('/events/42')
  })

  it('shows empty organizations, prevents invalid selection and handles creation denial', async () => {
    const empty = await mountPage('create')
    await flushPromises()
    expect(empty.wrapper.text()).toContain('event.organizations_empty')
    expect(empty.wrapper.find('form').exists()).toBe(false)
    getOrganizations.mockResolvedValue([current.organization_info])
    createEvent.mockRejectedValue(failure(403))
    const { wrapper } = await mountPage('create')
    await flushPromises()
    await wrapper.find('form').trigger('submit')
    expect(createEvent).not.toHaveBeenCalled()
    expect(wrapper.find('[role="alert"]').text()).toContain('event.choose_organization')
    await wrapper.find('select').setValue('1')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('event.create_denied')
  })

  it('retries failed organization loading without submitting', async () => {
    getOrganizations
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce([current.organization_info])
    const { wrapper } = await mountPage('create')
    await flushPromises()
    expect(wrapper.text()).toContain('error_loading')
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(wrapper.find('form').exists()).toBe(true)
    expect(createEvent).not.toHaveBeenCalled()
  })

  it('handles validation and network errors while preserving a creation draft', async () => {
    getOrganizations.mockResolvedValue([current.organization_info])
    createEvent
      .mockRejectedValueOnce(failure(400, { name: ['Invalid name'] }))
      .mockRejectedValueOnce(new Error('offline'))
    const { wrapper } = await mountPage('create')
    await flushPromises()
    await wrapper.find('select').setValue('1')
    const name = wrapper.find('input[maxlength="255"]')
    await name.setValue('Draft')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('Invalid name')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('event.save_error')
    expect((name.element as HTMLInputElement).value).toBe('Draft')
  })

  it('prevents duplicate creation and retains a link if navigation fails', async () => {
    getOrganizations.mockResolvedValue([current.organization_info])
    let resolve!: (value: { data: typeof current }) => void
    createEvent.mockReturnValue(new Promise((done) => (resolve = done)))
    const { wrapper, router } = await mountPage('create')
    await flushPromises()
    await wrapper.find('select').setValue('1')
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(router, 'push').mockRejectedValueOnce(new Error('navigation failed'))
    await wrapper.find('form').trigger('submit')
    await wrapper.find('form').trigger('submit')
    expect(createEvent).toHaveBeenCalledTimes(1)
    resolve({ data: current })
    await flushPromises()
    expect(wrapper.text()).toContain('event.created')
    expect(wrapper.find('a').attributes('href')).toBe('/new/events/42')
    expect(wrapper.find('form').exists()).toBe(false)
    log.mockRestore()
  })

  it('blocks creation for invalid dates and denied organization loading', async () => {
    getOrganizations
      .mockResolvedValueOnce([current.organization_info])
      .mockRejectedValueOnce(failure(403))
    const { wrapper } = await mountPage('create')
    await flushPromises()
    await wrapper.find('select').setValue('1')
    await wrapper.findAll('input[type="date"]')[0]!.setValue('2026-03-02')
    await wrapper.findAll('input[type="date"]')[1]!.setValue('2026-03-01')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.text()).toContain('event.date_order_error')
    expect(createEvent).not.toHaveBeenCalled()
    const denied = await mountPage('create')
    await flushPromises()
    expect(denied.wrapper.text()).toContain('event.create_denied')
    expect(denied.wrapper.find('form').exists()).toBe(false)
  })
})
