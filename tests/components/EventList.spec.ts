import { flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'

import { fakeEventList } from '../fixtures/events'
import { buildEvent } from '../fixtures/builders'
import { mountWithDefaults } from '../support/mount'

const { mockGetEvents, mockRouterPush, consoleErrorSpy } = vi.hoisted(() => ({
  mockGetEvents: vi.fn(),
  mockRouterPush: vi.fn(),
  consoleErrorSpy: vi.spyOn(console, 'error').mockImplementation(() => {}),
}))

vi.mock('../../src/services/kiti/events', () => ({
  default: {
    getEvents: mockGetEvents,
  },
}))

import EventList from '../../src/components/EventList.vue'

function mountComponent() {
  return mountWithDefaults(EventList, {
    global: {
      mocks: {
        $router: {
          push: mockRouterPush,
        },
      },
    },
  })
}

describe('EventList.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    consoleErrorSpy.mockClear()
    mockGetEvents.mockResolvedValue({
      results: [buildEvent(), buildEvent({ id: 43, name: 'Another Event' })],
      count: fakeEventList.length,
    })
  })

  it('requests events on mount with default pagination', async () => {
    const wrapper = mountComponent()
    await flushPromises()

    expect(mockGetEvents).toHaveBeenCalledWith({
      limit: 10,
      page: 1,
      search: '',
    })
    expect(wrapper.text()).toContain('Test Event')
    expect(wrapper.text()).toContain('Another Event')
  })

  it('updates the search query when the user types and uses it on request', async () => {
    const wrapper = mountComponent()
    await flushPromises()

    const input = wrapper.find('input')
    expect(input.exists()).toBe(true)

    await input.setValue('ranking')
    await wrapper.findComponent({ name: 'QTable' }).vm.$emit('request', {
      pagination: {
        sortBy: null,
        descending: false,
        page: 1,
        rowsPerPage: 10,
        rowsNumber: fakeEventList.length,
      },
    })
    await flushPromises()

    expect(mockGetEvents).toHaveBeenLastCalledWith({
      limit: 10,
      page: 1,
      search: 'ranking',
    })
  })

  it('navigates to the selected event detail page on row click', async () => {
    const wrapper = mountComponent()
    await flushPromises()

    await wrapper.findComponent({ name: 'QTable' }).vm.$emit('row-click', new Event('click'), fakeEventList[0])

    expect(mockRouterPush).toHaveBeenCalledWith({
      name: 'event-details',
      params: { id: fakeEventList[0]?.id },
    })
  })

  it('logs an error when loading events fails', async () => {
    const failure = new Error('network down')
    mockGetEvents.mockRejectedValueOnce(failure)

    mountComponent()
    await flushPromises()

    expect(consoleErrorSpy).toHaveBeenCalledWith('Failed to fetch events:', failure)
  })
})
