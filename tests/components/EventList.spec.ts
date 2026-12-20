import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'

import { fakeEventList } from '../fixtures/events'
import { buildEvent } from '../fixtures/builders'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'
import { useAppStore } from '@/stores/app'

const { mockGetEvents, mockRouterPush } = vi.hoisted(() => ({
  mockGetEvents: vi.fn(),
  mockRouterPush: vi.fn(),
}))

vi.mock('../../src/services/kiti/events', () => ({
  default: {
    getEvents: mockGetEvents,
  },
}))

vi.mock('../../src/services/kiti/users', () => ({
  getCurrentUser: vi.fn(),
}))

import EventList from '../../src/components/EventList.vue'

enableAutoUnmount(afterEach)

function mountComponent() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/events/:id', name: 'event-details', component: { template: '<div />' } },
      { path: '/events/create', name: 'event-create', component: { template: '<div />' } },
    ],
  })
  vi.spyOn(router, 'push').mockImplementation((to) => {
    mockRouterPush(to)
    return Promise.resolve()
  })

  return mountWithDefaults(EventList, {
    global: {
      plugins: [router],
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
    setActivePinia(createPinia())
    useAppStore().userStatus = 'ready'
    mockGetEvents.mockResolvedValue({
      results: [buildEvent(), buildEvent({ id: 43, name: 'Another Event' })],
      count: fakeEventList.length,
    })
  })

  it('requests events on mount with default pagination', async () => {
    const wrapper = mountComponent()
    await flushPromises()

    expect(mockGetEvents).toHaveBeenCalledWith({
      limit: 25,
      page: 1,
      search: '',
      until: new Date().toISOString().slice(0, 10),
      ordering: '-date_start',
      approved: true,
    })
    expect(wrapper.text()).toContain('Test Event')
    expect(wrapper.text()).toContain('Another Event')
  })

  it('updates translated column labels when the language changes', async () => {
    mockLocale.value = 'en'
    const wrapper = mountComponent()
    await flushPromises()
    const table = wrapper.findComponent({ name: 'QTable' })

    expect(table.props('columns').map((column: { label: string }) => column.label)).toEqual([
      'date',
      'name',
      'organizer',
      'location',
    ])

    mockLocale.value = 'fi'
    await wrapper.vm.$nextTick()

    expect(table.props('columns').map((column: { label: string }) => column.label)).toEqual([
      'Päivämäärä',
      'Nimi',
      'Järjestäjä',
      'Sijainti',
    ])
    mockLocale.value = 'en'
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
        rowsPerPage: 25,
        rowsNumber: fakeEventList.length,
      },
    })
    await flushPromises()

    expect(mockGetEvents).toHaveBeenLastCalledWith({
      limit: 25,
      page: 1,
      search: 'ranking',
      until: new Date().toISOString().slice(0, 10),
      ordering: '-date_start',
      approved: true,
    })
  })

  it('reloads the current page when language changes', async () => {
    mockLocale.value = 'en'
    mockGetEvents.mockResolvedValue({ count: 40, results: [buildEvent()] })
    const wrapper = mountComponent()
    await flushPromises()
    await wrapper.findComponent({ name: 'QTable' }).vm.$emit('request', {
      pagination: { page: 2, rowsPerPage: 25, rowsNumber: 40 },
    })
    await flushPromises()
    mockGetEvents.mockResolvedValueOnce({ count: 40, results: [buildEvent({ name: 'Uusi' })] })
    mockLocale.value = 'fi'
    await flushPromises()
    expect(mockGetEvents).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }))
    expect(wrapper.text()).toContain('Uusi')
    wrapper.unmount()
    mockLocale.value = 'en'
  })

  it('switches periods, resets pagination and keeps the search', async () => {
    const wrapper = mountComponent()
    await flushPromises()
    const table = wrapper.findComponent({ name: 'QTable' })
    await table.vm.$emit('request', {
      pagination: { page: 3, rowsPerPage: 25, rowsNumber: 40 },
    })
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'event.future')!
      .trigger('click')
    await flushPromises()

    expect(mockGetEvents).toHaveBeenLastCalledWith({
      limit: 25,
      page: 1,
      search: '',
      start: new Date().toISOString().slice(0, 10),
      ordering: 'date_start',
      approved: true,
    })
    expect(
      wrapper
        .findAll('button')
        .find((button) => button.text() === 'event.future')
        ?.attributes('aria-pressed'),
    ).toBe('true')
  })

  it('offers applied events only when authenticated and restores approval filtering on sign-out', async () => {
    const app = useAppStore()
    app.user.is_authenticated = true
    const wrapper = mountComponent()
    await flushPromises()

    await wrapper.findComponent({ name: 'QToggle' }).vm.$emit('update:modelValue', true)
    await flushPromises()
    expect(mockGetEvents).toHaveBeenLastCalledWith({
      limit: 25,
      page: 1,
      search: '',
      start: new Date().toISOString().slice(0, 10),
      ordering: 'date_start',
    })

    expect(
      wrapper
        .findComponent({ name: 'QTable' })
        .props('columns')
        .map((column: { name: string }) => column.name),
    ).toContain('approved')

    app.userStatus = 'error'
    await flushPromises()
    expect(wrapper.findComponent({ name: 'QToggle' }).exists()).toBe(false)
    expect(mockGetEvents).toHaveBeenLastCalledWith(expect.objectContaining({ approved: true }))
  })

  it('shows creation only to authenticated users in edit mode', async () => {
    const app = useAppStore()
    app.editMode = false
    app.user.is_authenticated = false
    const wrapper = mountComponent()
    await flushPromises()
    const createButton = () =>
      wrapper
        .findAllComponents({ name: 'QBtn' })
        .find((button) => button.props('label') === 'event.create')
    expect(createButton()).toBeUndefined()
    app.editMode = true
    await flushPromises()
    expect(createButton()).toBeUndefined()
    app.user.is_authenticated = true
    await flushPromises()
    expect(createButton()?.props('to')).toEqual({ name: 'event-create' })
    app.userStatus = 'error'
    await flushPromises()
    expect(createButton()).toBeUndefined()
  })

  it('ignores stale requests after changing filters', async () => {
    let resolveFirst!: (result: { results: ReturnType<typeof buildEvent>[]; count: number }) => void
    mockGetEvents.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveFirst = resolve
      }),
    )
    mockGetEvents.mockResolvedValueOnce({
      results: [buildEvent({ name: 'New selection' })],
      count: 1,
    })
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.text()).toContain('event.loading')
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'event.future')!
      .trigger('click')
    await flushPromises()
    resolveFirst({ results: [buildEvent({ name: 'Old selection' })], count: 1 })
    await flushPromises()
    expect(wrapper.text()).toContain('New selection')
    expect(wrapper.text()).not.toContain('Old selection')
    expect(wrapper.text()).not.toContain('event.loading')
  })

  it('ignores errors from an outdated request', async () => {
    let rejectFirst!: (reason: Error) => void
    mockGetEvents.mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        rejectFirst = reject
      }),
    )
    mockGetEvents.mockResolvedValueOnce({
      results: [buildEvent({ name: 'Current selection' })],
      count: 1,
    })
    const wrapper = mountComponent()
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'event.future')!
      .trigger('click')
    await flushPromises()
    rejectFirst(new Error('outdated failure'))
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Current selection')
  })

  it('shows an empty state and retries a failed request', async () => {
    mockGetEvents.mockRejectedValueOnce(new Error('offline'))
    mockGetEvents.mockResolvedValueOnce({ results: [], count: 0 })
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'retry')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('event.empty')
  })

  it('makes each row open its event link', async () => {
    const wrapper = mountComponent()
    await flushPromises()

    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(2)
    for (const row of rows) {
      expect(row.classes()).toContain('clickable-row')
      expect(row.findAll('a.row-link')).toHaveLength(1)
    }
    expect(rows[0]!.find('a.row-link').attributes('href')).toBe('/events/42')
  })

  it('provides keyboard-accessible event links and a named search field', async () => {
    const wrapper = mountComponent()
    await flushPromises()

    expect(wrapper.find('a[href="/events/42"]').text()).toBe('Test Event')
    expect(wrapper.find('input[aria-label="search"]').exists()).toBe(true)
  })

  it('lists only public competitions, including for signed-in users', async () => {
    useAppStore().user.is_authenticated = true
    mockGetEvents.mockResolvedValueOnce({
      results: [
        buildEvent({
          competitions: [
            { ...fakeEventList[0]!.competitions[0]!, type: 'Public competition', public: true },
            {
              ...fakeEventList[0]!.competitions[0]!,
              id: 2,
              type: 'Private competition',
              public: false,
            },
            { ...fakeEventList[0]!.competitions[0]!, id: 3, type: 'Unknown visibility' },
          ],
        }),
      ],
      count: 1,
    })
    const wrapper = mountComponent()
    await flushPromises()
    expect(wrapper.text()).toContain('Public competition')
    expect(wrapper.text()).not.toContain('Private competition')
    expect(wrapper.text()).not.toContain('Unknown visibility')
  })

  it('renders complete date ranges and omits repeated or missing end dates', async () => {
    mockGetEvents.mockResolvedValueOnce({
      results: [
        buildEvent({ date_start: '2027-09-04', date_end: '2027-09-05' }),
        buildEvent({ id: 43, date_start: '2027-09-04', date_end: '2027-09-04' }),
        buildEvent({ id: 44, date_start: '2027-09-04', date_end: '' }),
      ],
      count: 3,
    })
    const wrapper = mountComponent()
    await flushPromises()

    const dateRanges = wrapper.findAll('.event-date-mobile')
    expect(dateRanges).toHaveLength(3)
    expect(dateRanges[0]?.findAll('.event-date').map((date) => date.text())).toEqual([
      '2027-09-04',
      '2027-09-05',
    ])
    expect(dateRanges[1]?.findAll('.event-date')).toHaveLength(1)
    expect(dateRanges[2]?.findAll('.event-date')).toHaveLength(1)
  })

  it('shows an error banner when loading events fails', async () => {
    const failure = new Error('network down')
    mockGetEvents.mockRejectedValueOnce(failure)

    const wrapper = mountComponent()
    await flushPromises()

    expect(wrapper.findComponent({ name: 'QBanner' }).exists()).toBe(true)
    expect(wrapper.text()).toContain('error_loading')
  })
})
