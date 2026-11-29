import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'
import type { RecordRow } from '@/services/kiti/records'

const { getRecords } = vi.hoisted(() => ({ getRecords: vi.fn() }))
vi.mock('@/services/kiti/records', () => ({ getRecords }))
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
  mountWithDefaults(RecordResults, { props: { query }, global: { plugins: [router] } })

enableAutoUnmount(afterEach)
describe('RecordResults', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockLocale.value = 'en'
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
    expect(wrapper.find('a[href="/competitions/7"]').text()).toBe('Cup')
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

  it('opens the competition when a row is clicked', async () => {
    const push = vi.spyOn(router, 'push').mockResolvedValue(undefined)
    getRecords.mockResolvedValue([row(1)])
    const wrapper = mountResults()
    await flushPromises()
    await wrapper.find('tbody tr').trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'competition-details', params: { id: 7 } })
    push.mockRestore()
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
})
