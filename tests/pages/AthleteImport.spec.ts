import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'

const m = vi.hoisted(() => ({
  searchResultImportAthletes: vi.fn(),
  createAthlete: vi.fn(),
  updateAthlete: vi.fn(),
  getAllOrganizations: vi.fn(),
  readSpreadsheetFile: vi.fn(),
  writeFile: vi.fn(),
}))
const { app } = vi.hoisted(() => ({ app: { userStatus: 'ready', user: { is_staff: true } } }))
vi.mock('@/stores/app', () => ({ useAppStore: () => app }))
vi.mock('@/services/kiti/athletes', () => ({
  searchResultImportAthletes: m.searchResultImportAthletes,
  createAthlete: m.createAthlete,
  updateAthlete: m.updateAthlete,
}))
vi.mock('@/services/kiti/info', () => ({ getAllOrganizations: m.getAllOrganizations }))
vi.mock('@/utils/resultImport', () => ({ readSpreadsheetFile: m.readSpreadsheetFile }))
vi.mock('xlsx', () => ({
  utils: {
    json_to_sheet: vi.fn(() => ({})),
    book_new: vi.fn(() => ({})),
    book_append_sheet: vi.fn(),
  },
  writeFile: m.writeFile,
}))
import AthleteImport from '@/pages/AthleteImport.vue'

const row = (sportId: string) => ({
  sport_id: sportId,
  first_name: 'Ada',
  last_name: 'Example',
  organization: 'AC',
  gender: 'W',
  date_of_birth: '1990-05-06',
})

async function mountPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/info', name: 'info', component: {} }],
  })
  const wrapper = mountWithDefaults(AthleteImport, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

async function importFile(wrapper: Awaited<ReturnType<typeof mountPage>>) {
  wrapper.findComponent({ name: 'QFile' }).vm.$emit('update:modelValue', new File(['x'], 'a.xlsx'))
  await flushPromises()
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

enableAutoUnmount(afterEach)
describe('AthleteImport', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    app.user.is_staff = true
    m.getAllOrganizations.mockResolvedValue([{ id: 1, name: 'Alpha', abbreviation: 'AC' }])
    m.searchResultImportAthletes.mockResolvedValue([])
    m.createAthlete.mockResolvedValue({})
  })

  it('refuses non-staff users', async () => {
    app.user.is_staff = false
    const wrapper = await mountPage()
    expect(wrapper.get('[role="alert"]').text()).toContain('athlete_import.permission_denied')
    expect(m.getAllOrganizations).not.toHaveBeenCalled()
  })

  it('shows an organization loading error with retry', async () => {
    m.getAllOrganizations.mockRejectedValueOnce(new Error('x'))
    const wrapper = await mountPage()
    expect(wrapper.text()).toContain('athlete_import.load_error')
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).not.toContain('athlete_import.load_error')
  })

  it('creates new athletes, updates existing ones and reports failures', async () => {
    m.readSpreadsheetFile.mockResolvedValue([row('1'), row('2'), row('3'), { sport_id: '4' }])
    m.searchResultImportAthletes.mockImplementation((query: { sport_id: string }) =>
      Promise.resolve(
        query.sport_id === '2' ? [{ id: 9, first_name: 'Old', last_name: 'Example' }] : [],
      ),
    )
    m.updateAthlete.mockResolvedValue({ first_name: 'Ada', last_name: 'Example' })
    m.createAthlete
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(Object.assign(new Error('x'), { isAxiosError: true }))
    const wrapper = await mountPage()
    await importFile(wrapper)

    expect(m.createAthlete).toHaveBeenCalledWith(
      expect.objectContaining({ sport_id: '1', organization: 1 }),
    )
    expect(m.updateAthlete).toHaveBeenCalledWith(9, expect.objectContaining({ sport_id: '2' }))
    const rows = wrapper.findAll('tbody tr')
    expect(rows[0]!.text()).toContain('athlete_import.status_created')
    expect(rows[1]!.text()).toContain('athlete_import.status_updated')
    expect(rows[1]!.text()).toContain('athlete_import.first_name_changed')
    expect(rows[2]!.text()).toContain('athlete_import.api_error')
    expect(rows[3]!.text()).toContain('athlete_import.missing_first_name')

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'athlete_import.report')!
      .trigger('click')
    await vi.waitFor(() =>
      expect(m.writeFile).toHaveBeenCalledWith(expect.anything(), 'debug.xlsx'),
    )
  })

  it('uses a labelled semantic section for the horizontally scrollable results', async () => {
    m.readSpreadsheetFile.mockResolvedValue([row('1')])
    const wrapper = await mountPage()
    await importFile(wrapper)

    const results = wrapper.get('.table-scroll')
    expect(results.element.tagName).toBe('SECTION')
    expect(results.attributes('aria-labelledby')).toBe('athlete-import-results')
    expect(results.attributes('tabindex')).toBeUndefined()
  })

  it('processes athlete rows sequentially', async () => {
    m.readSpreadsheetFile.mockResolvedValue([row('1'), row('2')])
    let resolveFirstSearch!: (value: never[]) => void
    m.searchResultImportAthletes
      .mockImplementationOnce(() => new Promise((resolve) => (resolveFirstSearch = resolve)))
      .mockResolvedValue([])
    const wrapper = await mountPage()
    wrapper
      .findComponent({ name: 'QFile' })
      .vm.$emit('update:modelValue', new File(['x'], 'a.xlsx'))
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(m.searchResultImportAthletes).toHaveBeenCalledTimes(1)
    resolveFirstSearch([])
    await flushPromises()
    expect(m.searchResultImportAthletes).toHaveBeenCalledTimes(2)
  })

  it('shows server validation messages', async () => {
    m.readSpreadsheetFile.mockResolvedValue([row('1')])
    m.createAthlete.mockRejectedValue(
      Object.assign(new Error('x'), {
        isAxiosError: true,
        response: { data: { sport_id: ['Already used.'] } },
      }),
    )
    const wrapper = await mountPage()
    await importFile(wrapper)
    expect(wrapper.get('tbody').text()).toContain('Already used.')
  })

  it('reports empty and unreadable files', async () => {
    m.readSpreadsheetFile.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('x'))
    const wrapper = await mountPage()
    await importFile(wrapper)
    expect(wrapper.text()).toContain('athlete_import.no_rows')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('athlete_import.file_read_error')
  })
})
