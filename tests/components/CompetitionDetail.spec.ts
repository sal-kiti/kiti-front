import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { AxiosError } from 'axios'
import { reactive } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeCompetition } from '../fixtures/competitions'
import { mountWithDefaults } from '../support/mount'
import { createMockRoute } from '../support/router'
import { mockLocale } from '../support/i18n'
import { mockUserStatus, resetStoreMock, setMockUser } from '../support/stores'
import { authenticatedUser, staffUser, unauthenticatedUser } from '../fixtures/users'

const route = reactive(createMockRoute({ params: { id: '1' } }))
const { getCompetition } = vi.hoisted(() => ({ getCompetition: vi.fn() }))
vi.mock('vue-router', () => ({ useRoute: () => route }))
vi.mock('@/services/kiti/competitions', () => ({ getCompetition }))

import CompetitionDetail from '@/pages/CompetitionDetail.vue'

enableAutoUnmount(afterEach)

function mountPage() {
  return mountWithDefaults(CompetitionDetail, {
    global: {
      stubs: {
        RouterLink: { name: 'RouterLink', props: ['to'], template: '<a><slot /></a>' },
      },
    },
  })
}

describe('CompetitionDetail', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockLocale.value = 'en'
    resetStoreMock()
    route.params = { id: '1' }
    getCompetition.mockResolvedValue(fakeCompetition)
  })

  it.each([
    ['anonymous', unauthenticatedUser, false, false],
    ['ordinary user', authenticatedUser, false, false],
    [
      'unrelated manager',
      { ...authenticatedUser, area_manager: [2], sport_manager: [2] },
      false,
      false,
    ],
    ['area manager', { ...authenticatedUser, area_manager: [1] }, true, false],
    ['sport manager', { ...authenticatedUser, sport_manager: [1] }, true, false],
    ['staff', staffUser, true, true],
    ['superuser without staff status', { ...authenticatedUser, is_superuser: true }, false, false],
  ])(
    'shows read-only statuses to %s according to their role',
    async (_role, user, visible, trial) => {
      setMockUser(user)
      getCompetition.mockResolvedValueOnce({
        ...fakeCompetition,
        locked: true,
        approved: false,
        public: true,
        trial: true,
      })
      const wrapper = mountPage()
      await flushPromises()
      expect(wrapper.findAll('dt').some((item) => item.text() === 'competition.status')).toBe(
        visible,
      )
      expect(wrapper.findAll('dt').some((item) => item.text() === 'approved')).toBe(visible)
      expect(wrapper.findAll('dt').some((item) => item.text() === 'competition.visibility')).toBe(
        visible,
      )
      expect(wrapper.findAll('dt').some((item) => item.text() === 'competition.trial')).toBe(trial)
      expect(wrapper.find('input, button').exists()).toBe(false)
    },
  )

  it('hides missing status fields and does not expose statuses when user loading fails', async () => {
    setMockUser(staffUser)
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.findAll('dt').some((item) => item.text() === 'competition.status')).toBe(false)
    getCompetition.mockResolvedValueOnce({ ...fakeCompetition, locked: true })
    mockLocale.value = 'fi'
    await flushPromises()
    expect(wrapper.findAll('dt').some((item) => item.text() === 'competition.status')).toBe(true)
    mockUserStatus.value = 'error'
    await flushPromises()
    expect(wrapper.findAll('dt').some((item) => item.text() === 'competition.status')).toBe(false)
  })

  it.each([
    [true, false, true, false, ['locked', 'no', 'competition.public', 'no']],
    [false, true, false, true, ['competition.unlocked', 'yes', 'competition.hidden', 'yes']],
  ])('renders the actual status values', async (locked, approved, isPublic, trial, values) => {
    setMockUser(staffUser)
    getCompetition.mockResolvedValueOnce({
      ...fakeCompetition,
      locked,
      approved,
      public: isPublic,
      trial,
    })
    const wrapper = mountPage()
    await flushPromises()
    expect(
      wrapper
        .findAll('.competition-details > div')
        .slice(-4)
        .map((item) => item.get('dd').text()),
    ).toEqual(values)
  })

  it('handles a user without manager lists', async () => {
    const { area_manager: _area, sport_manager: _sport, ...user } = authenticatedUser
    setMockUser(user)
    getCompetition.mockResolvedValueOnce({ ...fakeCompetition, locked: true })
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.findAll('dt').some((item) => item.text() === 'competition.status')).toBe(false)
  })

  it('reloads in the new language and ignores the earlier response', async () => {
    let resolve!: (value: typeof fakeCompetition) => void
    getCompetition.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    getCompetition.mockResolvedValueOnce({ ...fakeCompetition, name: 'Kilpailu' })
    const wrapper = mountPage()
    mockLocale.value = 'fi'
    await flushPromises()
    resolve(fakeCompetition)
    await flushPromises()
    expect(wrapper.text()).toContain('Kilpailu')
    expect(wrapper.text()).not.toContain('Test competition')
    wrapper.unmount()
    mockLocale.value = 'en'
  })

  it('shows loading and then competition information with a link to the event', async () => {
    const wrapper = mountPage()
    expect(wrapper.get('[role="status"]').text()).toBe('competition.loading_detail')
    await flushPromises()
    expect(getCompetition).toHaveBeenCalledWith(1)
    expect(wrapper.text()).toContain('Test competition')
    expect(wrapper.text()).toContain('Competition description')
    expect(wrapper.text()).toContain('2024-01-01 - 2024-01-02')
    expect(wrapper.text()).toContain('Test Event')
    expect(wrapper.text()).toContain('10m competition')
    expect(wrapper.text()).toContain('Open')
    expect(wrapper.text()).toContain('Test Organization')
    expect(wrapper.text()).toContain('Test Location')
    expect(wrapper.text()).toContain('competition.unavailable')
    expect(wrapper.findAllComponents({ name: 'RouterLink' })[0]?.props('to')).toEqual({
      name: 'event-details',
      params: { id: 42 },
    })
  })

  it('shows a 404 without a retry button', async () => {
    const err = new AxiosError('Not found')
    err.response = { status: 404 } as never
    getCompetition.mockRejectedValueOnce(err)
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('error_404')
    expect(wrapper.find('[role="alert"] button').exists()).toBe(false)
  })

  it('handles competitions whose event and organization have been deleted', async () => {
    getCompetition.mockResolvedValueOnce({
      ...fakeCompetition,
      event: null,
      event_info: null,
      organization: null,
      organization_info: null,
    })
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.text()).toContain('Test competition')
    expect(wrapper.text()).not.toContain('Test Event')
    expect(wrapper.text()).not.toContain('Test Organization')
    expect(wrapper.findComponent({ name: 'RouterLink' }).exists()).toBe(false)
  })

  it('allows retry after a permission or network error', async () => {
    const err = new AxiosError('Forbidden')
    err.response = { status: 403 } as never
    getCompetition.mockRejectedValueOnce(err)
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('error_loading')
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Test competition')
    expect(getCompetition).toHaveBeenCalledTimes(2)
  })

  it.each(['0', '-1', '1e2', '1.5', '9007199254740992'])(
    'rejects invalid competition id %s',
    async (id) => {
      route.params.id = id
      const wrapper = mountPage()
      await flushPromises()
      expect(getCompetition).not.toHaveBeenCalled()
      expect(wrapper.get('[role="alert"]').text()).toContain('error_404')
    },
  )

  it('clears prior content and ignores stale responses after a route change', async () => {
    let resolve!: (value: typeof fakeCompetition) => void
    getCompetition.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    getCompetition.mockResolvedValueOnce({ ...fakeCompetition, id: 2, name: 'Second competition' })
    const wrapper = mountPage()
    route.params.id = '2'
    await flushPromises()
    expect(wrapper.text()).toContain('Second competition')
    resolve(fakeCompetition)
    await flushPromises()
    expect(wrapper.text()).not.toContain('Test competition')
    expect(wrapper.text()).toContain('Second competition')
  })

  it('ignores a rejected request after unmounting', async () => {
    let reject!: (error: Error) => void
    getCompetition.mockReturnValueOnce(
      new Promise((_resolve, fail) => {
        reject = fail
      }),
    )
    const wrapper = mountPage()
    wrapper.unmount()
    reject(new Error('offline'))
    await flushPromises()
    expect(getCompetition).toHaveBeenCalledOnce()
  })
})
