import { enableAutoUnmount, flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DivariCompetition from '@/pages/DivariCompetition.vue'
import { httpError } from '../support/axios'

const mocks = vi.hoisted(() => ({
  route: { params: { id: '5' } as Record<string, string> },
  app: { editMode: false },
  getDivariCompetition: vi.fn(),
  getDivariResults: vi.fn(),
}))

vi.mock('vue-router', () => ({ useRoute: () => mocks.route }))
vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))
vi.mock('@/stores/app', () => ({ useAppStore: () => mocks.app }))
vi.mock('@/services/kiti/divari', () => ({
  getDivariCompetition: mocks.getDivariCompetition,
  getDivariResults: mocks.getDivariResults,
}))

enableAutoUnmount(afterEach)

const competition = {
  id: 5,
  organization: 'Club',
  date: '2025-03-01',
  permissions: { write: true },
}

function mountPage() {
  return mount(DivariCompetition, { global: { stubs: { RouterLink: RouterLinkStub } } })
}

describe('DivariCompetition', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.route.params = { id: '5' }
    mocks.app.editMode = false
    mocks.getDivariCompetition.mockResolvedValue(competition)
    mocks.getDivariResults.mockResolvedValue([
      { id: 1, athlete: 'Aino', bow_type: 'recurve', target_type: '40', result: 450 },
    ])
  })

  it('shows the competition results in a table', async () => {
    const wrapper = mountPage()
    await flushPromises()

    expect(mocks.getDivariResults).toHaveBeenCalledWith(5)
    expect(wrapper.find('h1').text()).toBe('Club: 2025-03-01')
    expect(wrapper.findAll('th[scope="col"]')).toHaveLength(4)
    expect(wrapper.find('tbody').text()).toContain('Aino')
    expect(wrapper.find('tbody').text()).toContain('divari.bow_types.recurve')
    expect(wrapper.text()).not.toContain('divari.import')
  })

  it('offers the import only in edit mode with write permission', async () => {
    mocks.app.editMode = true
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.text()).toContain('divari.import')

    mocks.getDivariCompetition.mockResolvedValue({ ...competition, permissions: {} })
    const readOnly = mountPage()
    await flushPromises()
    expect(readOnly.text()).not.toContain('divari.import')
  })

  it('shows an empty state', async () => {
    mocks.getDivariResults.mockResolvedValue([])
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.text()).toContain('divari.no_results')
    expect(wrapper.find('table').exists()).toBe(false)
  })

  it('shows a retryable error', async () => {
    mocks.getDivariCompetition.mockRejectedValueOnce(httpError(404))
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('error_loading')

    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.find('h1').exists()).toBe(true)
  })
})
