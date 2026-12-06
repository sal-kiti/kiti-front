import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { AxiosError } from 'axios'
import { Notify } from 'quasar'
import { reactive } from 'vue'

import { mockGetEvent, mockPatchEvent, resetEventsAPIMock } from '../support/eventsAPI'
import { mockUserStatus, resetStoreMock, setMockEditMode, setMockUser } from '../support/stores'
import { fakeEvent, fakeEventUpdated } from '../fixtures/events'
import { authenticatedUser, staffUser, unauthenticatedUser, nullUser } from '../fixtures/users'
import { mountWithDefaults } from '../support/mount'
import { createMockRoute, resetMockRoute } from '../support/router'
import { mockLocale } from '../support/i18n'
import {
  competitionListStub,
  eventInformationBasicStub,
  eventInformationManagementStub,
} from '../support/quasar-stubs'

const mockRoute = reactive({
  ...createMockRoute({ params: { id: '42' } }),
  name: 'event-details' as string | undefined,
})

vi.mock('vue-router', () => ({
  useRoute: () => mockRoute,
}))
vi.mock('@/services/kiti/competitions', () => ({ getCompetitions: vi.fn() }))
vi.mock('@/components/EventContacts.vue', () => ({
  default: { props: ['eventId'], template: '<div data-testid="event-contacts" />' },
}))

import EventDetail from '../../src/components/EventDetail.vue'

enableAutoUnmount(afterEach)

function mountComponent() {
  return mountWithDefaults(EventDetail, {
    global: {
      stubs: {
        CompetitionList: competitionListStub,
        EventInformationBasic: eventInformationBasicStub,
        EventInformationManagement: eventInformationManagementStub,
        EventContacts: { props: ['eventId'], template: '<div data-testid="event-contacts" />' },
      },
    },
  })
}

describe('EventDetail.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockLocale.value = 'en'
    resetEventsAPIMock()
    resetStoreMock()
    setMockUser(staffUser)
    setMockEditMode(true)
    mockGetEvent.mockResolvedValue({
      data: { ...fakeEvent, locked: false, permissions: { update: true } },
    })
    resetMockRoute(mockRoute)
    mockRoute.params = { id: '42' }
    mockRoute.name = 'event-details'
  })

  it('reloads translated event data without unmounting related lists', async () => {
    const wrapper = mountComponent()
    await flushPromises()
    mockGetEvent.mockResolvedValueOnce({ data: { ...fakeEvent, name: 'Tapahtuma' } })
    mockLocale.value = 'fi'
    expect(wrapper.find('[data-testid="competition-list"]').exists()).toBe(true)
    await flushPromises()
    expect(wrapper.text()).toContain('Tapahtuma')
    expect(mockGetEvent).toHaveBeenCalledTimes(2)
    wrapper.unmount()
    mockLocale.value = 'en'
  })

  it('waits for an in-flight update before reloading the event in the new language', async () => {
    let resolve!: (value: { data: typeof fakeEvent }) => void
    mockPatchEvent.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    const wrapper = mountComponent()
    await flushPromises()
    await wrapper.get('[data-testid="event-info-management"]').trigger('click')
    mockLocale.value = 'fi'
    expect(mockGetEvent).toHaveBeenCalledTimes(1)
    mockGetEvent.mockResolvedValueOnce({ data: { ...fakeEvent, name: 'Tapahtuma' } })
    resolve({ data: fakeEvent })
    await flushPromises()
    expect(mockGetEvent).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('Tapahtuma')
    wrapper.unmount()
    mockLocale.value = 'en'
  })

  it('shows a loading spinner while fetching', () => {
    mockGetEvent.mockImplementation(() => new Promise(() => {}))
    const wrapper = mountComponent()
    expect(wrapper.findComponent({ name: 'QInnerLoading' }).props('showing')).toBe(true)
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('event.loading_detail')
  })

  it('hides spinner and renders event name on success', async () => {
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.findComponent({ name: 'QInnerLoading' }).props('showing')).toBe(false)
    expect(wrapper.text()).toContain('Test Event')
  })

  it('offers editing only with update permission and edit mode', async () => {
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.findComponent({ name: 'QBtn' }).props('to')).toEqual({
      name: 'event-edit',
      params: { id: 42 },
    })
    expect(
      wrapper
        .findAllComponents({ name: 'QBtn' })
        .some((button) => button.props('to')?.name === 'competition-create'),
    ).toBe(true)
    setMockEditMode(false)
    await wrapper.vm.$nextTick()
    expect(wrapper.findComponent({ name: 'QBtn' }).exists()).toBe(false)
  })

  it('shows the Django admin link only to staff in edit mode', async () => {
    const wrapper = mountComponent()
    await flushPromises()
    const adminButton = () =>
      wrapper
        .findAllComponents({ name: 'QBtn' })
        .find((button) => button.props('label') === 'athlete_page.admin')
    expect(adminButton()?.props('href')).toContain('/admin/results/event/42/')

    setMockEditMode(false)
    await wrapper.vm.$nextTick()
    expect(adminButton()).toBeUndefined()
    setMockEditMode(true)
    setMockUser(authenticatedUser)
    await wrapper.vm.$nextTick()
    expect(adminButton()).toBeUndefined()
  })

  it('renders EventInformationBasic after successful load', async () => {
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.find('[data-testid="event-info-basic"]').exists()).toBe(true)
  })

  it('renders CompetitionList after successful load', async () => {
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.find('[data-testid="competition-list"]').exists()).toBe(true)
  })

  it('only mounts contacts for a ready authenticated user', async () => {
    setMockUser(unauthenticatedUser)
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.find('[data-testid="event-contacts"]').exists()).toBe(false)
    setMockUser(authenticatedUser)
    await flushPromises()
    expect(wrapper.find('[data-testid="event-contacts"]').exists()).toBe(true)
    mockUserStatus.value = 'error'
    await flushPromises()
    expect(wrapper.find('[data-testid="event-contacts"]').exists()).toBe(false)
  })

  it('renders EventInformationManagement when the backend returns management fields', async () => {
    setMockUser(authenticatedUser)

    const wrapper = mountComponent()
    await flushPromises()

    expect(wrapper.find('[data-testid="event-info-management"]').exists()).toBe(true)
  })

  it('hides management information for an ordinary authenticated user', async () => {
    const { notes: _notes, ...publicEvent } = fakeEvent
    mockGetEvent.mockResolvedValue({ data: { ...publicEvent, permissions: { update: false } } })
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.find('[data-testid="event-info-management"]').exists()).toBe(false)
  })

  it('keeps management information read-only when the event is not editable', async () => {
    mockGetEvent.mockResolvedValue({
      data: { ...fakeEvent, locked: true, permissions: { update: false } },
    })
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.getComponent(eventInformationManagementStub).props('canUpdate')).toBe(false)
    await wrapper.get('[data-testid="event-info-management"]').trigger('click')
    expect(mockPatchEvent).not.toHaveBeenCalled()
  })

  it.each([
    ['staff', { ...authenticatedUser, is_staff: true }, true],
    ['superuser', { ...authenticatedUser, is_superuser: true }, true],
    ['matching area manager', { ...authenticatedUser, area_manager: [1] }, true],
    ['matching sport manager', { ...authenticatedUser, sport_manager: [1] }, true],
    ['unrelated manager', { ...authenticatedUser, area_manager: [2], sport_manager: [2] }, false],
    ['organizer without manager role', authenticatedUser, false],
  ])('allows status changes for %s only when authorized', async (_role, user, allowed) => {
    setMockUser(user)
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.getComponent(eventInformationManagementStub).props('canUpdate')).toBe(allowed)
    await wrapper.get('[data-testid="event-info-management"]').trigger('click')
    expect(mockPatchEvent).toHaveBeenCalledTimes(allowed ? 1 : 0)
  })

  it('still requires event update permission for a manager', async () => {
    setMockUser({ ...authenticatedUser, area_manager: [1] })
    mockGetEvent.mockResolvedValue({
      data: { ...fakeEvent, locked: false, permissions: { update: false } },
    })
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.getComponent(eventInformationManagementStub).props('canUpdate')).toBe(false)
    await wrapper.get('[data-testid="event-info-management"]').trigger('click')
    expect(mockPatchEvent).not.toHaveBeenCalled()
  })

  it.each(['loading', 'error'] as const)(
    'hides management information when user status is %s',
    async (status) => {
      mockUserStatus.value = status
      const wrapper = mountComponent()
      await flushPromises()
      expect(wrapper.find('[data-testid="event-info-management"]').exists()).toBe(false)
    },
  )

  it('hides EventInformationManagement when user is not authenticated', async () => {
    setMockUser(unauthenticatedUser)

    const wrapper = mountComponent()
    await flushPromises()

    expect(wrapper.find('[data-testid="event-info-management"]').exists()).toBe(false)
  })

  it('hides EventInformationManagement when user is null', async () => {
    setMockUser(nullUser)

    const wrapper = mountComponent()
    await flushPromises()

    expect(wrapper.find('[data-testid="event-info-management"]').exists()).toBe(false)
  })

  it('shows error banner on 404', async () => {
    const err = new AxiosError('Not found')
    err.response = { status: 404 } as never
    mockGetEvent.mockRejectedValue(err)

    const wrapper = mountComponent()
    await flushPromises()

    expect(wrapper.findComponent({ name: 'QBanner' }).exists()).toBe(true)
    expect(wrapper.find('[role="alert"] button').exists()).toBe(false)
    expect(Notify.create).not.toHaveBeenCalled()
  })

  it('retries a failed event request', async () => {
    mockGetEvent.mockRejectedValueOnce(new Error('offline'))
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('error_loading')
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(mockGetEvent).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Test Event')
  })

  it('clears the previous event and ignores late responses when the route changes', async () => {
    let resolveOld!: (value: { data: typeof fakeEvent }) => void
    let resolveNew!: (value: { data: typeof fakeEvent }) => void
    mockGetEvent.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveOld = resolve
      }),
    )
    mockGetEvent.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveNew = resolve
      }),
    )
    const wrapper = mountComponent()
    mockRoute.params.id = '43'
    await wrapper.vm.$nextTick()
    expect(mockGetEvent).toHaveBeenLastCalledWith(43)
    expect(wrapper.find('[data-testid="event-contacts"]').exists()).toBe(false)
    resolveOld({ data: fakeEvent })
    await flushPromises()
    expect(wrapper.text()).not.toContain('Test Event')
    expect(wrapper.findComponent({ name: 'QInnerLoading' }).props('showing')).toBe(true)
    resolveNew({ data: { ...fakeEvent, id: 43, name: 'Another Event' } })
    await flushPromises()
    expect(wrapper.text()).toContain('Another Event')
    expect(wrapper.getComponent(competitionListStub).props('eventId')).toBe(43)
  })

  it('does not reload an event when navigation changes to a competition route', async () => {
    const wrapper = mountComponent()
    await flushPromises()
    expect(mockGetEvent).toHaveBeenCalledOnce()

    mockRoute.name = 'competition-details'
    mockRoute.params.id = '5837'
    await wrapper.vm.$nextTick()
    expect(mockGetEvent).toHaveBeenCalledOnce()

    mockLocale.value = 'fi'
    expect(mockGetEvent).toHaveBeenCalledOnce()
    wrapper.unmount()
    mockLocale.value = 'en'
  })

  it('ignores a stale load failure after navigating away', async () => {
    let rejectOld!: (error: Error) => void
    mockGetEvent.mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        rejectOld = reject
      }),
    )
    const wrapper = mountComponent()
    mockRoute.params.id = '43'
    await flushPromises()
    rejectOld(new Error('offline'))
    await flushPromises()
    expect(wrapper.text()).toContain('Test Event')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(Notify.create).not.toHaveBeenCalled()
  })

  it('removes old details while a new event loads', async () => {
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.find('[data-testid="event-contacts"]').exists()).toBe(true)
    mockGetEvent.mockReturnValueOnce(new Promise(() => {}))
    mockRoute.params.id = '43'
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).not.toContain('Test Event')
    expect(wrapper.find('[data-testid="event-contacts"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="competition-list"]').exists()).toBe(false)
  })

  it('does not apply load responses after unmounting', async () => {
    let reject!: (error: Error) => void
    mockGetEvent.mockReturnValueOnce(
      new Promise((_resolve, fail) => {
        reject = fail
      }),
    )
    const wrapper = mountComponent()
    wrapper.unmount()
    reject(new Error('offline'))
    await flushPromises()
    expect(Notify.create).not.toHaveBeenCalled()
  })

  it('shows a notification for unknown load errors', async () => {
    mockGetEvent.mockRejectedValue(new Error('boom'))

    const wrapper = mountComponent()
    await flushPromises()

    expect(Notify.create).toHaveBeenCalledWith(
      expect.objectContaining({
        color: 'negative',
        message: 'error_loading',
      }),
    )
    expect(wrapper.text()).not.toContain('Test Event')
  })

  it('shows an error banner for unknown load errors with a response', async () => {
    const err = new AxiosError('Server error')
    err.response = {
      status: 500,
      data: { detail: 'broken' },
    } as never
    mockGetEvent.mockRejectedValue(err)

    const wrapper = mountComponent()
    await flushPromises()

    expect(Notify.create).toHaveBeenCalledWith(
      expect.objectContaining({
        color: 'negative',
        message: 'error_loading',
      }),
    )
    expect(wrapper.findComponent({ name: 'QBanner' }).exists()).toBe(true)
  })

  it('calls patchEvent and updates event on EventUpdate emit', async () => {
    mockPatchEvent.mockResolvedValue({ data: fakeEventUpdated })

    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.getComponent(competitionListStub).props('revision')).toBe(0)

    await wrapper.get('[data-testid="event-info-management"]').trigger('click')
    await flushPromises()

    expect(mockPatchEvent).toHaveBeenCalledWith(42, {
      ...fakeEvent,
      locked: false,
      permissions: { update: true },
    })
    expect(wrapper.text()).toContain('Updated Event')
    expect(wrapper.getComponent(competitionListStub).props('revision')).toBe(1)
  })

  it('shows a permission notification when patching fails with 403', async () => {
    const err = new AxiosError('Forbidden')
    err.response = { status: 403 } as never
    mockPatchEvent.mockRejectedValue(err)

    const wrapper = mountComponent()
    await flushPromises()
    await wrapper.get('[data-testid="event-info-management"]').trigger('click')
    await flushPromises()

    expect(Notify.create).toHaveBeenCalledWith(
      expect.objectContaining({
        color: 'negative',
        message: 'error_update_no_permission',
      }),
    )
    expect(wrapper.text()).toContain('Test Event')
    expect(wrapper.getComponent(competitionListStub).props('revision')).toBe(0)
  })

  it('prevents overlapping updates while saving and applies the returned event', async () => {
    let resolvePatch!: (value: { data: typeof fakeEvent }) => void
    mockPatchEvent.mockReturnValueOnce(
      new Promise((resolve) => {
        resolvePatch = resolve
      }),
    )
    const wrapper = mountComponent()
    await flushPromises()
    const button = wrapper.get('[data-testid="event-info-management"]')
    await button.trigger('click')
    expect(wrapper.getComponent(eventInformationManagementStub).props('saving')).toBe(true)
    await button.trigger('click')
    expect(mockPatchEvent).toHaveBeenCalledOnce()
    resolvePatch({ data: fakeEventUpdated })
    await flushPromises()
    expect(wrapper.text()).toContain('Updated Event')
    expect(wrapper.getComponent(eventInformationManagementStub).props('saving')).toBe(false)
  })

  it('does not let an earlier event update overwrite or unlock a new event', async () => {
    let resolveOld!: (value: { data: typeof fakeEvent }) => void
    let resolveNew!: (value: { data: typeof fakeEvent }) => void
    mockPatchEvent.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveOld = resolve
      }),
    )
    mockPatchEvent.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveNew = resolve
      }),
    )
    const wrapper = mountComponent()
    await flushPromises()
    await wrapper.get('[data-testid="event-info-management"]').trigger('click')
    mockGetEvent.mockResolvedValueOnce({
      data: {
        ...fakeEvent,
        id: 43,
        name: 'Another Event',
        locked: false,
        permissions: { update: true },
      },
    })
    mockRoute.params.id = '43'
    await flushPromises()
    await wrapper.get('[data-testid="event-info-management"]').trigger('click')
    resolveOld({ data: fakeEventUpdated })
    await flushPromises()
    expect(wrapper.text()).toContain('Another Event')
    expect(wrapper.getComponent(eventInformationManagementStub).props('saving')).toBe(true)
    expect(wrapper.getComponent(competitionListStub).props('revision')).toBe(0)
    resolveNew({ data: { ...fakeEvent, id: 43, name: 'Updated Another Event' } })
    await flushPromises()
    expect(wrapper.text()).toContain('Updated Another Event')
    expect(wrapper.getComponent(eventInformationManagementStub).props('saving')).toBe(false)
  })

  it('reports a denied update after navigating away without changing the new event', async () => {
    let reject!: (error: AxiosError) => void
    mockPatchEvent.mockReturnValueOnce(
      new Promise((_resolve, fail) => {
        reject = fail
      }),
    )
    const wrapper = mountComponent()
    await flushPromises()
    await wrapper.get('[data-testid="event-info-management"]').trigger('click')
    mockGetEvent.mockResolvedValueOnce({
      data: {
        ...fakeEvent,
        id: 43,
        name: 'Another Event',
        locked: false,
        permissions: { update: true },
      },
    })
    mockRoute.params.id = '43'
    await flushPromises()
    const denied = new AxiosError('Forbidden')
    denied.response = { status: 403 } as never
    reject(denied)
    await flushPromises()
    expect(Notify.create).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'error_update_no_permission' }),
    )
    expect(wrapper.text()).toContain('Another Event')
  })

  it('reports a non-permission update failure without changing the event', async () => {
    mockPatchEvent.mockRejectedValue(new Error('offline'))
    const wrapper = mountComponent()
    await flushPromises()
    await wrapper.get('[data-testid="event-info-management"]').trigger('click')
    await flushPromises()
    expect(Notify.create).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'error_loading' }),
    )
    expect(wrapper.text()).toContain('Test Event')
    expect(wrapper.getComponent(eventInformationManagementStub).props('saving')).toBe(false)
  })

  it('shows a notification and skips loading when route id is invalid', async () => {
    mockRoute.params.id = 'not-a-number'

    const wrapper = mountComponent()
    await flushPromises()

    expect(mockGetEvent).not.toHaveBeenCalled()
    expect(Notify.create).toHaveBeenCalledWith(
      expect.objectContaining({
        color: 'negative',
        message: 'error_loading',
      }),
    )
    expect(wrapper.findComponent({ name: 'QInnerLoading' }).props('showing')).toBe(false)
    expect(wrapper.text()).not.toContain('Test Event')
    expect(wrapper.find('[role="alert"] button').exists()).toBe(false)
  })

  it.each(['0', '-1', '1e2', '1.5', '9007199254740992'])(
    'does not request invalid event id %s',
    async (id) => {
      mockRoute.params.id = id
      const wrapper = mountComponent()
      await flushPromises()
      expect(mockGetEvent).not.toHaveBeenCalled()
      expect(wrapper.get('[role="alert"]').text()).toContain('error_loading')
    },
  )
})
