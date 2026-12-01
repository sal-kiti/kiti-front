import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import { fakeEvent } from '../fixtures/events'
import { fakeCompetition } from '../fixtures/competitions'
import { resetStoreMock, setMockUser } from '../support/stores'
import { unauthenticatedUser } from '../fixtures/users'
import { mockLocale } from '../support/i18n'

const { getEvent, getOrganizations, getSports, getLevels, getTypes, createCompetition } =
  vi.hoisted(() => ({
    getEvent: vi.fn(),
    getOrganizations: vi.fn(),
    getSports: vi.fn(),
    getLevels: vi.fn(),
    getTypes: vi.fn(),
    createCompetition: vi.fn(),
  }))
vi.mock('@/services/kiti/events', () => ({ default: { getEvent } }))
vi.mock('@/services/kiti/info', () => ({ getManagedOrganizations: getOrganizations }))
vi.mock('@/services/kiti/competitions', () => ({
  getSports,
  getCompetitionLevels: getLevels,
  getCompetitionTypes: getTypes,
  createCompetition,
}))
import CompetitionCreate from '@/pages/CompetitionCreate.vue'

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
      {
        path: '/events/:id/competitions/create',
        name: 'competition-create',
        component: CompetitionCreate,
      },
      { path: '/events/:id', name: 'event-details', component: { template: '<div />' } },
      {
        path: '/competitions/:id',
        name: 'competition-details',
        component: { template: '<div />' },
      },
    ],
  })
  await router.push(`/events/${id}/competitions/create`)
  return {
    wrapper: mountWithDefaults(CompetitionCreate, { global: { plugins: [router] } }),
    router,
  }
}

async function selectOptions(wrapper: ReturnType<typeof mountWithDefaults>) {
  const selects = wrapper.findAll('select')
  await selects[1]!.setValue('1')
  await flushPromises()
  await selects[2]!.setValue('1')
  await selects[3]!.setValue('1')
}

enableAutoUnmount(afterEach)
describe('CompetitionCreate', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    resetStoreMock()
    mockLocale.value = 'en'
    getEvent.mockResolvedValue({ data: current })
    getOrganizations.mockResolvedValue([current.organization_info])
    getSports.mockResolvedValue([{ id: 1, name: 'Rifle' }])
    getLevels.mockResolvedValue([{ id: 1, name: 'Open' }])
    getTypes.mockResolvedValue([{ id: 1, name: '10m', layout: 3 }])
    createCompetition.mockResolvedValue(fakeCompetition)
  })

  it('prefills from event and creates using the selected type layout', async () => {
    const { wrapper, router } = await mountPage()
    await flushPromises()
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe(current.name)
    await selectOptions(wrapper)
    expect(getTypes).toHaveBeenCalledWith(1)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(createCompetition).toHaveBeenCalledWith({
      event: 42,
      name: current.name,
      description: '',
      location: current.location,
      date_start: current.date_start,
      date_end: current.date_end,
      organization: 1,
      type: 1,
      level: 1,
      layout: 3,
    })
    expect(router.currentRoute.value.path).toBe('/competitions/1')
  })

  it('denies access without event permission or authentication', async () => {
    getEvent.mockResolvedValueOnce({ data: { ...current, permissions: { update: false } } })
    const denied = await mountPage()
    await flushPromises()
    expect(denied.wrapper.text()).toContain('competition.create_denied')
    expect(getOrganizations).not.toHaveBeenCalled()
    setMockUser(unauthenticatedUser)
    const anonymous = await mountPage()
    await flushPromises()
    expect(anonymous.wrapper.find('form').exists()).toBe(false)
  })

  it('handles loading errors, empty organizations and type errors with retries', async () => {
    getEvent.mockRejectedValueOnce(new Error('offline'))
    getOrganizations.mockResolvedValueOnce([])
    const { wrapper } = await mountPage()
    await flushPromises()
    expect(wrapper.text()).toContain('error_loading')
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('competition.required_options')
    await wrapper.find('button').trigger('click')
    await flushPromises()
    getTypes.mockRejectedValueOnce(new Error('offline'))
    await wrapper.findAll('select')[1]!.setValue('1')
    await flushPromises()
    expect(wrapper.text()).toContain('competition.types_error')
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('select')[2]!.findAll('option')).toHaveLength(2)
  })

  it('rejects invalid selection and event dates, then shows validation and permission errors', async () => {
    createCompetition
      .mockRejectedValueOnce(failure(400, { name: ['Invalid name'] }))
      .mockRejectedValueOnce(failure(403))
    const { wrapper } = await mountPage()
    await flushPromises()
    await wrapper.find('form').trigger('submit')
    expect(wrapper.text()).toContain('competition.invalid_selection')
    await selectOptions(wrapper)
    await wrapper.findAll('input[type="date"]')[0]!.setValue('2023-12-31')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.text()).toContain('competition.event_dates_error')
    await wrapper.findAll('input[type="date"]')[0]!.setValue('2024-01-01')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Invalid name')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('competition.create_denied')
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe(current.name)
  })

  it('prevents duplicate submissions and retains a link if navigation fails', async () => {
    let resolve!: (value: typeof fakeCompetition) => void
    createCompetition.mockReturnValue(
      new Promise((done) => {
        resolve = done
      }),
    )
    const { wrapper, router } = await mountPage()
    await flushPromises()
    await selectOptions(wrapper)
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(router, 'push').mockRejectedValueOnce(new Error('navigation'))
    await wrapper.find('form').trigger('submit')
    await wrapper.find('form').trigger('submit')
    expect(createCompetition).toHaveBeenCalledTimes(1)
    resolve(fakeCompetition)
    await flushPromises()
    expect(wrapper.text()).toContain('competition.created')
    expect(wrapper.find('a').attributes('href')).toBe('/new/competitions/1')
    log.mockRestore()
  })

  it('ignores stale type responses when the selected sport changes', async () => {
    let resolve!: (value: object[]) => void
    getSports.mockResolvedValue([
      { id: 1, name: 'One' },
      { id: 2, name: 'Two' },
    ])
    getTypes
      .mockReturnValueOnce(
        new Promise((done) => {
          resolve = done
        }),
      )
      .mockResolvedValueOnce([{ id: 2, name: 'New' }])
    const { wrapper } = await mountPage()
    await flushPromises()
    await wrapper.findAll('select')[1]!.setValue('1')
    await wrapper.findAll('select')[1]!.setValue('2')
    await flushPromises()
    resolve([{ id: 1, name: 'Old' }])
    await flushPromises()
    expect(wrapper.findAll('select')[2]!.text()).toContain('New')
    expect(wrapper.findAll('select')[2]!.text()).not.toContain('Old')
  })

  it('reloads translated choices without discarding the draft or selection', async () => {
    const { wrapper } = await mountPage()
    await flushPromises()
    await selectOptions(wrapper)
    await wrapper.find('input').setValue('Draft')
    getSports.mockResolvedValue([{ id: 1, name: 'Kivääri' }])
    getTypes.mockResolvedValue([{ id: 1, name: 'Laji', layout: 3 }])
    mockLocale.value = 'fi'
    await flushPromises()
    expect(wrapper.findAll('select')[1]!.text()).toContain('Kivääri')
    expect(wrapper.findAll('select')[2]!.text()).toContain('Laji')
    expect((wrapper.findAll('select')[2]!.element as HTMLSelectElement).value).toBe('1')
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('Draft')
    wrapper.unmount()
    mockLocale.value = 'en'
  })
})
