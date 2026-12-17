import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { AxiosError } from 'axios'
import { reactive } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  matCheck,
  matClear,
  matLock,
  matLockOpen,
  matVisibility,
} from '@quasar/extras/material-icons'
import { fakeCompetition } from '../fixtures/competitions'
import { mountWithDefaults } from '../support/mount'
import { createMockRoute } from '../support/router'
import { mockLocale } from '../support/i18n'
import { mockUserStatus, resetStoreMock, setMockEditMode, setMockUser } from '../support/stores'
import { authenticatedUser, staffUser, unauthenticatedUser } from '../fixtures/users'

const route = reactive(createMockRoute({ params: { id: '1' } }))
const { getCompetition, patchCompetitionStatus } = vi.hoisted(() => ({
  getCompetition: vi.fn(),
  patchCompetitionStatus: vi.fn(),
}))
vi.mock('vue-router', () => ({ useRoute: () => route }))
vi.mock('@/services/kiti/competitions', () => ({ getCompetition, patchCompetitionStatus }))
vi.mock('@/services/kiti/results', () => ({ getCompetitionResults: vi.fn() }))

import CompetitionDetail from '@/pages/CompetitionDetail.vue'

enableAutoUnmount(afterEach)

function mountPage() {
  return mountWithDefaults(CompetitionDetail, {
    global: {
      stubs: {
        RouterLink: { name: 'RouterLink', props: ['to'], template: '<a><slot /></a>' },
        CompetitionResults: true,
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

  it('only offers editing with edit mode, authentication, permission and a linked event', async () => {
    setMockUser(authenticatedUser)
    getCompetition.mockResolvedValue({ ...fakeCompetition, permissions: { update: true } })
    const wrapper = mountPage()
    await flushPromises()
    const editButton = () =>
      wrapper
        .findAllComponents({ name: 'QBtn' })
        .find((button) => button.props('label') === 'competition.edit')
    expect(editButton()).toBeUndefined()
    setMockEditMode(true)
    await flushPromises()
    expect(editButton()?.props('to')).toEqual({ name: 'competition-edit', params: { id: 1 } })
    mockUserStatus.value = 'error'
    await flushPromises()
    expect(editButton()).toBeUndefined()
    mockUserStatus.value = 'ready'
    getCompetition.mockResolvedValue({
      ...fakeCompetition,
      event: null,
      permissions: { update: true },
    })
    mockLocale.value = 'fi'
    await flushPromises()
    expect(editButton()).toBeUndefined()
  })

  it('shows admin and change-log links only to staff in edit mode', async () => {
    setMockUser(staffUser)
    setMockEditMode(true)
    const wrapper = mountPage()
    await flushPromises()
    const buttons = wrapper.findAllComponents({ name: 'QBtn' })
    expect(
      buttons.find((button) => button.props('label') === 'athlete_page.admin')?.props('href'),
    ).toContain('/admin/results/competition/1/')
    expect(
      buttons.find((button) => button.props('label') === 'change_log')?.props('href'),
    ).toContain('/admin/results/competition/1/history/')

    setMockEditMode(false)
    await wrapper.vm.$nextTick()
    expect(
      wrapper
        .findAllComponents({ name: 'QBtn' })
        .some((button) => button.props('label') === 'athlete_page.admin'),
    ).toBe(false)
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
      expect(wrapper.findAll('dt').some((item) => item.text() === 'locked')).toBe(visible)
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
    expect(wrapper.findAll('dt').some((item) => item.text() === 'locked')).toBe(false)
    getCompetition.mockResolvedValueOnce({ ...fakeCompetition, locked: true })
    mockLocale.value = 'fi'
    await flushPromises()
    expect(wrapper.findAll('dt').some((item) => item.text() === 'locked')).toBe(true)
    mockUserStatus.value = 'error'
    await flushPromises()
    expect(wrapper.findAll('dt').some((item) => item.text() === 'locked')).toBe(false)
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
    expect(wrapper.findAll('dt').some((item) => item.text() === 'locked')).toBe(false)
  })

  it.each([
    ['locked', 'locked'],
    ['approved', 'approved'],
    ['published', 'public'],
    ['competition.trial', 'trial'],
  ] as const)('updates %s from the server response', async (label, field) => {
    setMockUser(staffUser)
    setMockEditMode(true)
    const current = {
      ...fakeCompetition,
      permissions: { update: true },
      locked: false,
      approved: false,
      public: false,
      trial: false,
    }
    getCompetition.mockResolvedValueOnce(current)
    patchCompetitionStatus.mockResolvedValueOnce({ ...current, [field]: true })
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.get(`[role="switch"][aria-label="${label}"]`).trigger('click')
    await flushPromises()
    expect(patchCompetitionStatus).toHaveBeenCalledWith(1, { [field]: true })
    expect(wrapper.get(`[role="switch"][aria-label="${label}"]`).attributes('aria-checked')).toBe(
      'true',
    )
  })

  it('restricts controls by edit mode, permissions and role', async () => {
    const current = {
      ...fakeCompetition,
      permissions: { update: true },
      locked: false,
      approved: false,
      public: false,
      trial: false,
    }
    setMockUser({ ...authenticatedUser, sport_manager: [1] })
    setMockEditMode(true)
    getCompetition.mockResolvedValueOnce(current)
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.findAll('[role="switch"]')).toHaveLength(3)
    setMockEditMode(false)
    await flushPromises()
    expect(wrapper.findAll('[role="switch"]')).toHaveLength(0)
    setMockEditMode(true)
    getCompetition.mockResolvedValueOnce({ ...current, permissions: { update: false } })
    mockLocale.value = 'fi'
    await flushPromises()
    expect(wrapper.findAll('[role="switch"]')).toHaveLength(0)
  })

  it('uses the same icons and colors as event status switches', async () => {
    setMockUser(staffUser)
    setMockEditMode(true)
    getCompetition.mockResolvedValueOnce({
      ...fakeCompetition,
      permissions: { update: true },
      locked: false,
      approved: false,
      public: false,
      trial: false,
    })
    const wrapper = mountPage()
    await flushPromises()
    const switches = wrapper.findAllComponents({ name: 'QToggle' })
    expect(
      switches.map((item) => [
        item.props('checkedIcon'),
        item.props('uncheckedIcon'),
        item.props('color'),
      ]),
    ).toEqual([
      [matLock, matLockOpen, 'black'],
      [matCheck, matClear, 'green'],
      [matVisibility, matClear, 'green'],
      [matCheck, matClear, 'green'],
    ])
  })

  it.each([
    ['staff', staffUser, true, 4],
    ['staff without update permission', staffUser, false, 0],
    ['area manager', { ...authenticatedUser, area_manager: [1] }, true, 3],
    ['sport manager', { ...authenticatedUser, sport_manager: [1] }, true, 3],
    ['manager without update permission', { ...authenticatedUser, sport_manager: [1] }, false, 0],
    ['ordinary organizer', authenticatedUser, true, 0],
    ['anonymous user', unauthenticatedUser, true, 0],
  ])('gates editable controls for %s', async (_role, user, permission, count) => {
    setMockUser(user)
    setMockEditMode(true)
    getCompetition.mockResolvedValueOnce({
      ...fakeCompetition,
      permissions: { update: permission },
      locked: false,
      approved: false,
      public: false,
      trial: false,
    })
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.findAll('[role="switch"]')).toHaveLength(count)
    if (!count) expect(patchCompetitionStatus).not.toHaveBeenCalled()
  })

  it.each([
    [403, 'competition.update_denied'],
    [400, 'competition.update_failed'],
    [500, 'competition.update_failed'],
  ])('keeps values unchanged and reports update failure %s', async (status, message) => {
    setMockUser(staffUser)
    setMockEditMode(true)
    getCompetition.mockResolvedValueOnce({
      ...fakeCompetition,
      permissions: { update: true },
      locked: false,
    })
    const err = new AxiosError('failed')
    err.response = { status } as never
    patchCompetitionStatus.mockRejectedValueOnce(err)
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.get('[role="switch"][aria-label="locked"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain(message)
    expect(wrapper.get('[role="switch"][aria-label="locked"]').attributes('aria-checked')).toBe(
      'false',
    )
  })

  it('defers a locale reload while saving and ignores stale updates after navigation', async () => {
    setMockUser(staffUser)
    setMockEditMode(true)
    const current = { ...fakeCompetition, permissions: { update: true }, locked: false }
    getCompetition.mockResolvedValueOnce(current)
    let resolve!: (value: typeof current) => void
    patchCompetitionStatus.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.get('[role="switch"][aria-label="locked"]').trigger('click')
    expect(wrapper.get('[role="switch"]').attributes('aria-disabled')).toBe('true')
    mockLocale.value = 'fi'
    expect(getCompetition).toHaveBeenCalledTimes(1)
    getCompetition.mockResolvedValueOnce({ ...current, locked: true, name: 'Kilpailu' })
    resolve({ ...current, locked: true })
    await flushPromises()
    expect(getCompetition).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('Kilpailu')

    let resolveOld!: (value: typeof current) => void
    patchCompetitionStatus.mockReturnValueOnce(
      new Promise((done) => {
        resolveOld = done
      }),
    )
    await wrapper.get('[role="switch"][aria-label="locked"]').trigger('click')
    getCompetition.mockResolvedValueOnce({ ...current, id: 2, name: 'Second competition' })
    route.params.id = '2'
    await flushPromises()
    resolveOld(current)
    await flushPromises()
    expect(wrapper.text()).toContain('Second competition')
    expect(wrapper.text()).not.toContain('Test competition')
  })

  it('reloads in the new locale after a failed update and keeps the error visible', async () => {
    setMockUser(staffUser)
    setMockEditMode(true)
    const current = { ...fakeCompetition, permissions: { update: true }, locked: false }
    getCompetition.mockResolvedValue(current)
    let reject!: (reason: Error) => void
    patchCompetitionStatus.mockReturnValueOnce(
      new Promise((_resolve, fail) => {
        reject = fail
      }),
    )
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.get('[role="switch"][aria-label="locked"]').trigger('click')
    mockLocale.value = 'fi'
    reject(new Error('offline'))
    await flushPromises()
    expect(getCompetition).toHaveBeenCalledTimes(2)
    expect(wrapper.get('[role="alert"]').text()).toContain('competition.update_failed')
    expect(wrapper.get('[role="switch"][aria-label="locked"]').attributes('aria-checked')).toBe(
      'false',
    )
  })

  it('ignores a failed update after navigating to another competition', async () => {
    setMockUser(staffUser)
    setMockEditMode(true)
    getCompetition.mockResolvedValueOnce({
      ...fakeCompetition,
      permissions: { update: true },
      locked: false,
    })
    let reject!: (reason: Error) => void
    patchCompetitionStatus.mockReturnValueOnce(
      new Promise((_resolve, fail) => {
        reject = fail
      }),
    )
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.get('[role="switch"][aria-label="locked"]').trigger('click')
    getCompetition.mockResolvedValueOnce({ ...fakeCompetition, id: 2, name: 'Second competition' })
    route.params.id = '2'
    await flushPromises()
    reject(new Error('offline'))
    await flushPromises()
    expect(wrapper.text()).toContain('Second competition')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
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
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('competition.loading_detail')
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
    expect(wrapper.findComponent({ name: 'CompetitionResults' }).props('competitionId')).toBe(1)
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
