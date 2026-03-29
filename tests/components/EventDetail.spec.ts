import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { AxiosError } from 'axios'
import { Notify } from 'quasar'

import { mockGetEvent, mockPatchEvent, resetEventsAPIMock } from '../support/eventsAPI'
import { resetStoreMock, setMockUser } from '../support/stores'
import { fakeEvent, fakeEventUpdated } from '../fixtures/events'
import { authenticatedUser, unauthenticatedUser, nullUser } from '../fixtures/users'
import { mountWithDefaults } from '../support/mount'
import { createMockRoute, resetMockRoute } from '../support/router'
import {
  competitionListStub,
  eventInformationBasicStub,
  eventInformationManagementStub,
} from '../support/quasar-stubs'

const mockRoute = createMockRoute({ params: { id: '42' } })

vi.mock('vue-router', () => ({
  useRoute: () => mockRoute,
}))

import EventDetail from '../../src/components/EventDetail.vue'

function mountComponent() {
  return mountWithDefaults(EventDetail, {
    global: {
      stubs: {
        CompetitionList: competitionListStub,
        EventInformationBasic: eventInformationBasicStub,
        EventInformationManagement: eventInformationManagementStub,
      },
    },
  })
}

describe('EventDetail.vue', () => {
  const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

  beforeEach(() => {
    vi.clearAllMocks()
    resetEventsAPIMock()
    resetStoreMock()
    resetMockRoute(mockRoute)
    mockRoute.params = { id: '42' }
  })

  afterEach(() => {
    consoleLogSpy.mockClear()
  })

  it('shows a loading spinner while fetching', () => {
    mockGetEvent.mockImplementation(() => new Promise(() => {}))
    const wrapper = mountComponent()
    expect(wrapper.findComponent({ name: 'QInnerLoading' }).props('showing')).toBe(true)
  })

  it('hides spinner and renders event name on success', async () => {
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.findComponent({ name: 'QInnerLoading' }).props('showing')).toBe(false)
    expect(wrapper.text()).toContain('Test Event')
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

  it('renders EventInformationManagement when user is authenticated', async () => {
    setMockUser(authenticatedUser)

    const wrapper = mountComponent()
    await flushPromises()

    expect(wrapper.find('[data-testid="event-info-management"]').exists()).toBe(true)
  })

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
    expect(consoleLogSpy).not.toHaveBeenCalled()
    expect(wrapper.text()).not.toContain('Test Event')
  })

  it('prints the error response when available for unknown load errors', async () => {
    const err = new AxiosError('Server error')
    err.response = {
      status: 500,
      data: { detail: 'broken' },
    } as never
    mockGetEvent.mockRejectedValue(err)

    mountComponent()
    await flushPromises()

    expect(consoleLogSpy).toHaveBeenCalledWith('Could not load event data:', err.response)
    expect(Notify.create).toHaveBeenCalledWith(
      expect.objectContaining({
        color: 'negative',
        message: 'error_loading',
      }),
    )
  })

  it('calls patchEvent and updates event on EventUpdate emit', async () => {
    mockPatchEvent.mockResolvedValue({ data: fakeEventUpdated })

    const wrapper = mountComponent()
    await flushPromises()

    await wrapper.get('[data-testid="event-info-management"]').trigger('click')
    await flushPromises()

    expect(mockPatchEvent).toHaveBeenCalledWith(42, fakeEvent)
    expect(wrapper.text()).toContain('Updated Event')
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
    expect(consoleLogSpy).not.toHaveBeenCalled()
    expect(wrapper.findComponent({ name: 'QInnerLoading' }).props('showing')).toBe(false)
    expect(wrapper.text()).not.toContain('Test Event')
  })
})
