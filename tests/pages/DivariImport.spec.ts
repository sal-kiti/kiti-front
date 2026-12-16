import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QFile } from 'quasar'
import DivariImport from '@/pages/DivariImport.vue'
import { httpError } from '../support/axios'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  route: { params: { id: '5' } as Record<string, string> },
  readSpreadsheetFile: vi.fn(),
  getDivariCompetition: vi.fn(),
  getDivariSeasons: vi.fn(),
  getDivariResults: vi.fn(),
  createDivariResult: vi.fn(),
  updateDivariResult: vi.fn(),
  calculateDivariSeason: vi.fn(),
}))

vi.mock('vue-router', () => ({
  useRoute: () => mocks.route,
  useRouter: () => ({ push: mocks.push }),
}))
vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key} ${JSON.stringify(params)}` : key,
  }),
}))
vi.mock('@/utils/resultImport', () => ({ readSpreadsheetFile: mocks.readSpreadsheetFile }))
vi.mock('@/services/kiti/divari', () => ({
  getDivariCompetition: mocks.getDivariCompetition,
  getDivariSeasons: mocks.getDivariSeasons,
  getDivariResults: mocks.getDivariResults,
  createDivariResult: mocks.createDivariResult,
  updateDivariResult: mocks.updateDivariResult,
  calculateDivariSeason: mocks.calculateDivariSeason,
}))

enableAutoUnmount(afterEach)

const competition = { id: 5, organization: 'Club', date: '2025-03-01', permissions: {} }
const existing = { id: 11, athlete: 'Aino', bow_type: 'recurve', target_type: '40', result: 400 }

async function mountAndImport(rows: Record<string, string>[]) {
  mocks.readSpreadsheetFile.mockResolvedValue(rows)
  const wrapper = mount(DivariImport)
  await flushPromises()
  wrapper.findComponent(QFile).vm.$emit('update:modelValue', new File(['x'], 'results.csv'))
  await flushPromises()
  await wrapper.find('form').trigger('submit')
  await flushPromises()
  return wrapper
}

describe('DivariImport', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.route.params = { id: '5' }
    mocks.getDivariCompetition.mockResolvedValue(competition)
    mocks.getDivariSeasons.mockResolvedValue([
      { id: 1, date_start: '2025-01-01', date_end: '2025-12-31' },
      { id: 2, date_start: '2026-01-01', date_end: '2026-12-31' },
    ])
    mocks.getDivariResults.mockResolvedValue([existing])
    mocks.createDivariResult.mockResolvedValue({})
    mocks.updateDivariResult.mockResolvedValue({})
    mocks.calculateDivariSeason.mockResolvedValue({ season: 1, calculated: 'true' })
  })

  it('creates new results, updates existing ones and recalculates the matching season', async () => {
    const wrapper = await mountAndImport([
      { athlete: 'Aino', bow: 'Tähtäin', target: '40 cm', result: '450' },
      { athlete: 'Eino', bow: 'talja', target: '60', result: '500' },
    ])

    expect(mocks.updateDivariResult).toHaveBeenCalledWith(11, {
      competition: 5,
      athlete: 'Aino',
      bow_type: 'recurve',
      target_type: '40',
      result: 450,
    })
    expect(mocks.createDivariResult).toHaveBeenCalledWith(
      expect.objectContaining({ athlete: 'Eino', bow_type: 'compound', target_type: '60' }),
    )
    expect(mocks.calculateDivariSeason).toHaveBeenCalledExactlyOnceWith(1)
    expect(mocks.getDivariResults).toHaveBeenCalledTimes(2)
    const status = wrapper.find('output').text()
    expect(status).toContain('divari.import_summary {"saved":2,"total":2}')
    expect(status).toContain('divari.calculated')
    expect(wrapper.text()).toContain('divari.import_state.updated')
    expect(wrapper.text()).toContain('divari.import_state.imported')
  })

  it('shows row validation, backend validation and permission errors per row', async () => {
    mocks.createDivariResult
      .mockRejectedValueOnce(httpError(400, { non_field_errors: ['Too old'] }))
      .mockRejectedValueOnce(httpError(403))
    const wrapper = await mountAndImport([
      { athlete: '', bow: 'crossbow', target: '40', result: '800' },
      { athlete: 'Eino', bow: 'recurve', target: '60', result: '500' },
      { athlete: 'Toivo', bow: 'recurve', target: '60', result: '500' },
    ])

    const rows = wrapper.findAll('tbody tr').map((row) => row.text())
    expect(rows[0]).toContain('divari.import_error.missing_athlete')
    expect(rows[0]).toContain('divari.import_error.invalid_bow')
    expect(rows[0]).toContain('divari.import_error.invalid_result {"max":720}')
    expect(rows[1]).toContain('Too old')
    expect(rows[2]).toContain('divari.import_denied')
    expect(rows.every((row) => row.includes('divari.import_state.failed'))).toBe(true)
    expect(mocks.calculateDivariSeason).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('divari.import_summary {"saved":0,"total":3}')
  })

  it('keeps saved rows visible and offers a retry when recalculation fails', async () => {
    mocks.calculateDivariSeason.mockRejectedValueOnce(httpError(500))
    const wrapper = await mountAndImport([
      { athlete: 'Eino', bow: 'recurve', target: '60', result: '500' },
    ])

    const alert = wrapper.find('[role="alert"]')
    expect(alert.text()).toContain('divari.calculation_failed')
    expect(wrapper.text()).toContain('divari.import_state.imported')

    await alert.find('button').trigger('click')
    await flushPromises()
    expect(mocks.calculateDivariSeason).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.find('output').text()).toContain('divari.calculated')
  })

  it('reports when no season contains the competition date', async () => {
    mocks.getDivariSeasons.mockResolvedValue([])
    const wrapper = await mountAndImport([
      { athlete: 'Eino', bow: 'recurve', target: '60', result: '500' },
    ])

    expect(mocks.calculateDivariSeason).not.toHaveBeenCalled()
    expect(wrapper.find('output').text()).toContain('divari.calculation_no_season')
  })

  it('reports unreadable and empty files without hiding the form', async () => {
    mocks.readSpreadsheetFile.mockRejectedValueOnce(new Error('bad file'))
    const wrapper = await mountAndImport([])
    expect(wrapper.find('[role="alert"]').text()).toBe('divari.import_read_error')
    expect(wrapper.find('form').exists()).toBe(true)

    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toBe('divari.import_empty')
    expect(mocks.createDivariResult).not.toHaveBeenCalled()
  })

  it('shows a retryable load error', async () => {
    mocks.getDivariCompetition.mockRejectedValueOnce(httpError(500))
    const wrapper = mount(DivariImport)
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('error_loading')
    expect(wrapper.find('form').exists()).toBe(false)

    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('form').exists()).toBe(true)
  })

  it('opens the competition results after an import', async () => {
    const wrapper = await mountAndImport([
      { athlete: 'Eino', bow: 'recurve', target: '60', result: '500' },
    ])
    const button = wrapper.findAll('button').find((item) => item.text() === 'divari.show_results')
    await button!.trigger('click')
    expect(mocks.push).toHaveBeenCalledWith({ name: 'divari-competition', params: { id: 5 } })
  })

  it('treats an invalid route id as a load error', async () => {
    mocks.route.params = { id: 'abc' }
    const wrapper = mount(DivariImport)
    await flushPromises()
    expect(mocks.getDivariCompetition).not.toHaveBeenCalled()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
  })
})
