import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'

const { searchResultImportAthletes, writeFile } = vi.hoisted(() => ({
  searchResultImportAthletes: vi.fn(),
  writeFile: vi.fn(),
}))
vi.mock('@/services/kiti/athletes', () => ({ searchResultImportAthletes }))
vi.mock('xlsx', () => ({
  utils: {
    json_to_sheet: vi.fn(() => ({})),
    book_new: vi.fn(() => ({})),
    book_append_sheet: vi.fn(),
  },
  writeFile,
}))
import AthleteCheck from '@/pages/AthleteCheck.vue'

const athlete = {
  first_name: 'Ada',
  last_name: 'Example',
  organization_info: { abbreviation: 'CL' },
  info: [{ type: 'licence', value: 'A', date_start: '2026-01-01', date_end: '2026-12-31' }],
}

async function mountPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/info', name: 'info', component: {} }],
  })
  const wrapper = mountWithDefaults(AthleteCheck, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

async function submit(wrapper: Awaited<ReturnType<typeof mountPage>>, ids: string, date = '') {
  await wrapper.get('textarea').setValue(ids)
  if (date) await wrapper.get('input[type="date"]').setValue(date)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

enableAutoUnmount(afterEach)
describe('AthleteCheck', () => {
  beforeEach(() => vi.resetAllMocks())

  it('checks each sport ID and downloads the result', async () => {
    searchResultImportAthletes.mockImplementation((query: { sport_id: string }) =>
      Promise.resolve(query.sport_id === '1' ? [athlete] : []),
    )
    const wrapper = await mountPage()
    await submit(wrapper, '1\n2', '2026-06-01')
    expect(searchResultImportAthletes).toHaveBeenCalledTimes(2)
    const rows = wrapper.findAll('tbody tr')
    expect(rows[0]!.text()).toContain('Ada')
    expect(rows[0]!.text()).toContain('CL')
    expect(rows[1]!.text()).toContain('tools.no_athletes_found')

    const download = wrapper.findAll('button').find((b) => b.text() === 'tools.download_excel')!
    await download.trigger('click')
    await vi.waitFor(() =>
      expect(writeFile).toHaveBeenCalledWith(expect.anything(), 'athlete_check.xlsx'),
    )
  })

  it('marks a failed lookup and continues', async () => {
    searchResultImportAthletes.mockRejectedValueOnce(new Error('x')).mockResolvedValue([athlete])
    const wrapper = await mountPage()
    await submit(wrapper, '1\n2')
    expect(wrapper.get('[role="alert"]').text()).toContain('tools.check_failed')
    const rows = wrapper.findAll('tbody tr')
    expect(rows[0]!.text()).toContain('tools.check_row_failed')
    expect(rows[1]!.text()).toContain('Ada')
  })
})
