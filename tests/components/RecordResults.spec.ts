import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'
import type { RecordRow } from '@/services/kiti/records'

const { getRecords, updateRecordStatus, deleteRecord, app } = vi.hoisted(() => ({
  getRecords: vi.fn(),
  updateRecordStatus: vi.fn(),
  deleteRecord: vi.fn(),
  app: {
    userStatus: 'ready',
    editMode: false,
    user: { is_authenticated: false, is_staff: false, is_superuser: false },
  },
}))
vi.mock('@/stores/app', () => ({ useAppStore: () => app }))
vi.mock('@/services/kiti/records', () => ({ getRecords, updateRecordStatus, deleteRecord }))
import RecordResults from '@/components/RecordResults.vue'

const athlete = { id: 1, first_name: 'Ada', last_name: 'Example' }
const row = (
  id: number,
  extra: Record<string, unknown> = {},
  result: Record<string, unknown> = {},
) =>
  ({
    id,
    type: 1,
    category: 'W',
    approved: true,
    historical: false,
    date_start: '2024-01-02',
    partial_result: null,
    permissions: { update: false },
    level: 'SE',
    result: {
      athlete,
      first_name: 'Ada',
      last_name: 'Example',
      organization: 'ABC',
      result: '598',
      decimals: 0,
      team_members: [],
      competition: { id: 7, name: 'Cup', type_info: { name: 'Air rifle' } },
      ...result,
    },
    ...extra,
  }) as unknown as RecordRow

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/competitions/:id', name: 'competition-details', component: {} },
    { path: '/athletes/:id', name: 'athlete-details', component: {} },
  ],
})
const query = { sport: 1, historical: false }
const mountResults = () =>
  mountWithDefaults(RecordResults, {
    props: { query },
    global: {
      plugins: [router],
      stubs: {
        QDialog: { props: ['modelValue'], template: '<div v-if="modelValue"><slot /></div>' },
      },
    },
  })

enableAutoUnmount(afterEach)
describe('RecordResults', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockLocale.value = 'en'
    app.userStatus = 'ready'
    app.editMode = false
    app.user = { is_authenticated: false, is_staff: false, is_superuser: false }
  })

  it('shows loading, grouped records with links and statuses', async () => {
    getRecords.mockResolvedValue([
      row(1),
      row(2, { approved: false }),
      row(3, { historical: true }),
    ])
    const wrapper = mountResults()
    expect(wrapper.text()).toContain('record_page.loading')
    await flushPromises()
    expect(getRecords).toHaveBeenCalledWith(query)
    expect(wrapper.find('h3').text()).toBe('Air rifle')
    expect(wrapper.text()).toContain('record_page.count')
    const statuses = wrapper.findAll('tbody tr').map((tr) => tr.findAll('td')[2]!.text())
    expect(statuses).toEqual([
      'record_page.approved',
      'record_page.preliminary',
      'record_page.historical',
    ])
    expect(wrapper.find('a[href="/athletes/1"]').text()).toBe('Ada Example')
    expect(wrapper.findAll('a[href="/competitions/7"]').some((link) => link.text() === 'Cup')).toBe(
      true,
    )
  })

  it('shows teams and links their members', async () => {
    getRecords.mockResolvedValue([
      row(
        1,
        {},
        {
          athlete: null,
          last_name: 'Team A',
          team_members: [{ id: 5, first_name: 'Lee', last_name: 'Roe' }],
        },
      ),
    ])
    const wrapper = mountResults()
    await flushPromises()
    expect(wrapper.text()).toContain('stats.team: Team A')
    expect(wrapper.find('a[href="/athletes/5"]').text()).toBe('Lee Roe')
  })

  it('sorts records by category and numeric result in both directions', async () => {
    getRecords.mockResolvedValue([
      row(1, { category: 'M' }, { result: '100' }),
      row(2, { category: 'W' }, { result: '9' }),
      row(3, { category: 'A' }, { result: '40' }),
    ])
    const wrapper = mountResults()
    await flushPromises()

    expect(wrapper.findAll('tbody tr').map((tr) => tr.findAll('td')[0]!.text())).toEqual([
      'A',
      'M',
      'W',
    ])
    const resultSort = wrapper
      .findAll('th button')
      .find((button) => button.text().includes('stats.result'))!
    await resultSort.trigger('click')
    expect(wrapper.find('th[aria-sort="ascending"] button').text()).toContain('stats.result')
    expect(wrapper.findAll('tbody tr').map((tr) => tr.findAll('td')[1]!.text())).toEqual([
      '9',
      '40',
      '100',
    ])

    await resultSort.trigger('click')
    expect(wrapper.find('th[aria-sort="descending"] button').text()).toContain('stats.result')
    expect(wrapper.findAll('tbody tr').map((tr) => tr.findAll('td')[1]!.text())).toEqual([
      '100',
      '40',
      '9',
    ])
  })

  it('sorts records by approval status, level, and date', async () => {
    getRecords.mockResolvedValue([
      row(1, { approved: true, level: 'C', date_start: '2024-01-02' }),
      row(2, { approved: false, level: 'A', date_start: '2024-02-01' }),
      row(3, { approved: true, level: 'B', date_start: '2024-01-01' }),
    ])
    const wrapper = mountResults()
    await flushPromises()

    const sortButton = (label: string) =>
      wrapper.findAll('th button').find((button) => button.text().includes(label))!

    await sortButton('record_page.status').trigger('click')
    expect(wrapper.find('th[aria-sort="ascending"] button').text()).toContain('record_page.status')
    expect(wrapper.findAll('tbody tr').map((tr) => tr.findAll('td')[2]!.text())).toEqual([
      'record_page.preliminary',
      'record_page.approved',
      'record_page.approved',
    ])

    await sortButton('record_page.level').trigger('click')
    expect(wrapper.findAll('tbody tr').map((tr) => tr.findAll('td')[3]!.text())).toEqual([
      'A',
      'B',
      'C',
    ])

    await sortButton('date').trigger('click')
    expect(wrapper.findAll('tbody tr').map((tr) => tr.findAll('td').at(-1)!.text())).toEqual([
      '2024-01-01',
      '2024-01-02',
      '2024-02-01',
    ])
  })

  it('opens the competition through its link', async () => {
    const push = vi.spyOn(router, 'push').mockResolvedValue(undefined)
    getRecords.mockResolvedValue([row(1)])
    const wrapper = mountResults()
    await flushPromises()
    await wrapper.find('a[href="/competitions/7"]').trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'competition-details', params: { id: 7 } })
    push.mockRestore()
  })

  it('stretches the competition link over each record row', async () => {
    getRecords.mockResolvedValue([row(1)])
    const wrapper = mountResults()
    await flushPromises()
    const links = wrapper.findAll('tr.clickable-row a.row-link')
    expect(links.map((link) => link.attributes('href'))).toEqual(['/competitions/7'])
  })

  it('shows the empty state', async () => {
    getRecords.mockResolvedValue([])
    const wrapper = mountResults()
    await flushPromises()
    expect(wrapper.text()).toContain('record_page.empty')
  })

  it('shows an error, retries and reloads on locale change', async () => {
    getRecords.mockRejectedValueOnce(new Error('x')).mockResolvedValue([row(1)])
    const wrapper = mountResults()
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('error_loading')
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('h3').exists()).toBe(true)
    mockLocale.value = 'fi'
    await flushPromises()
    expect(getRecords).toHaveBeenCalledTimes(3)
  })

  it('ignores stale responses', async () => {
    let resolve!: (value: RecordRow[]) => void
    getRecords.mockReturnValueOnce(new Promise<RecordRow[]>((done) => (resolve = done)))
    getRecords.mockResolvedValueOnce([row(2)])
    const wrapper = mountResults()
    mockLocale.value = 'fi'
    await flushPromises()
    resolve([row(1, { category: 'STALE' })])
    await flushPromises()
    expect(wrapper.text()).not.toContain('STALE')
    expect(wrapper.find('tbody tr').exists()).toBe(true)
  })

  it('only offers actions in edit mode to authorized users', async () => {
    getRecords.mockResolvedValue([row(1, { approved: false, permissions: { update: true } })])
    const wrapper = mountResults()
    await flushPromises()
    expect(wrapper.text()).not.toContain('record_page.approve')
    wrapper.unmount()
    app.user.is_authenticated = true
    app.editMode = true
    const authorized = mountResults()
    await flushPromises()
    expect(authorized.text()).toContain('record_page.approve')
    expect(authorized.text()).toContain('record_page.delete')
    expect(authorized.text()).not.toContain('athlete_page.admin')
  })

  it('updates status and reloads the list to reflect server side effects', async () => {
    app.user = { is_authenticated: true, is_staff: true, is_superuser: false }
    app.editMode = true
    getRecords.mockResolvedValue([row(1)]).mockResolvedValueOnce([row(1, { approved: false })])
    updateRecordStatus.mockResolvedValue({})
    const wrapper = mountResults()
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'record_page.approve')!
      .trigger('click')
    await flushPromises()
    expect(updateRecordStatus).toHaveBeenCalledWith(1, { approved: true })
    expect(getRecords).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('record_page.cancel_approval')
    expect(wrapper.find('a[href$="/admin/results/record/1/change/"]').exists()).toBe(true)
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'record_page.set_historical')!
      .trigger('click')
    await flushPromises()
    expect(updateRecordStatus).toHaveBeenLastCalledWith(1, { historical: true })
  })

  it('reports forbidden updates and leaves the record unchanged', async () => {
    app.user = { is_authenticated: true, is_staff: false, is_superuser: false }
    app.editMode = true
    getRecords.mockResolvedValue([row(1, { approved: false, permissions: { update: true } })])
    updateRecordStatus.mockRejectedValue(new Error('Forbidden'))
    const wrapper = mountResults()
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'record_page.approve')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('record_page.action_error')
    expect(wrapper.text()).toContain('record_page.preliminary')
    expect(getRecords).toHaveBeenCalledTimes(1)
  })

  it('confirms deletion of a preliminary record and reloads', async () => {
    app.user = { is_authenticated: true, is_staff: true, is_superuser: false }
    app.editMode = true
    getRecords.mockResolvedValueOnce([row(1, { approved: false })]).mockResolvedValueOnce([])
    deleteRecord.mockResolvedValue(undefined)
    const wrapper = mountResults()
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'record_page.delete')!
      .trigger('click')
    expect(deleteRecord).not.toHaveBeenCalled()
    await wrapper
      .get('[role="alertdialog"]')
      .findAll('button')
      .find((button) => button.text() === 'record_page.delete')!
      .trigger('click')
    await flushPromises()
    expect(deleteRecord).toHaveBeenCalledWith(1)
    expect(wrapper.text()).toContain('record_page.empty')
  })

  it('restores a historical record and reports a failed deletion', async () => {
    app.user = { is_authenticated: true, is_staff: false, is_superuser: false }
    app.editMode = true
    const permission = { update: true }
    getRecords
      .mockResolvedValueOnce([row(1, { historical: true, permissions: permission })])
      .mockResolvedValueOnce([row(1, { approved: false, permissions: permission })])
    updateRecordStatus.mockResolvedValue({})
    deleteRecord.mockRejectedValue(new Error('Forbidden'))
    const wrapper = mountResults()
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'record_page.cancel_historical')!
      .trigger('click')
    await flushPromises()
    expect(updateRecordStatus).toHaveBeenCalledWith(1, { historical: false })
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'record_page.delete')!
      .trigger('click')
    await wrapper
      .get('[role="alertdialog"]')
      .findAll('button')
      .find((button) => button.text() === 'record_page.delete')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('record_page.action_error')
    expect(wrapper.text()).toContain('record_page.preliminary')
  })
})
