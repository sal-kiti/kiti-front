import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { AxiosError } from 'axios'
import { reactive } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { components } from '@/services/kiti/schema'
import { fakeCompetition } from '../fixtures/competitions'
import { createMockRoute } from '../support/router'
import { mountWithDefaults } from '../support/mount'
import { resetStoreMock, setMockEditMode, setMockUser } from '../support/stores'
import { authenticatedUser } from '../fixtures/users'
import type { FeatureContribution } from '@/features/registry'
import { siusImportFeature } from '@/features/siusImport'

const route = reactive(createMockRoute({ params: { id: '1' } }))
const mocks = vi.hoisted(() => ({
  getCompetition: vi.fn(),
  getAllReferenceItems: vi.fn(),
  getCompetitionResultTypes: vi.fn(),
  getCompetitionRawResults: vi.fn(),
  searchResultImportAthletes: vi.fn(),
  createExternalAthlete: vi.fn(),
  createImportedResult: vi.fn(),
  updateResult: vi.fn(),
}))

const profile = vi.hoisted(() => ({ features: [] as FeatureContribution[] }))

vi.mock('vue-router', () => ({ useRoute: () => route }))
vi.mock('@/organization/active', () => ({ getActiveOrganizationProfile: () => profile }))
vi.mock('@/services/kiti/competitions', () => ({
  getCompetition: mocks.getCompetition,
  getAllReferenceItems: mocks.getAllReferenceItems,
  getCompetitionResultTypes: mocks.getCompetitionResultTypes,
}))
vi.mock('@/services/kiti/athletes', () => ({
  searchResultImportAthletes: mocks.searchResultImportAthletes,
  createExternalAthlete: mocks.createExternalAthlete,
}))
vi.mock('@/services/kiti/results', () => ({
  getCompetitionRawResults: mocks.getCompetitionRawResults,
  createImportedResult: mocks.createImportedResult,
  updateResult: mocks.updateResult,
}))

import ResultImport from '@/pages/ResultImport.vue'
// Preloaded so that the on-demand spreadsheet library and SIUS parser are available within
// flushPromises.
import 'xlsx'
import '@/utils/siusImport'

enableAutoUnmount(afterEach)

const category = {
  id: 2,
  abbreviation: 'Senior',
  name: 'Senior',
  division: 1,
  division_info: { id: 1, name: 'Open', abbreviation: 'O', permissions: {} },
  team: false,
} as components['schemas']['Category']
const teamCategory = { ...category, id: 5, abbreviation: 'Team', team: true }
const partialType = {
  id: 7,
  competition_type: 1,
  name: 'Partial',
  abbreviation: 'part',
  max_result: '10',
  min_result: '0',
  permissions: {},
} as components['schemas']['CompetitionResultType']
const organization = {
  id: 3,
  name: 'Example Club',
  abbreviation: 'ORG',
  external: false,
} as components['schemas']['Organization']
const athlete = {
  id: 4,
  first_name: 'Ada',
  last_name: 'Example',
  sport_id: '123',
  organization: 3,
  organization_info: organization,
  additional_organizations: [],
  info: [],
} as components['schemas']['AthleteLimited']

async function importSiusFile(
  wrapper: ReturnType<typeof mountPage>,
  defaultCategory: string,
  file = new File([',Rank,Bib No,Name,Nation,Total\n,1,123,Example Ada,ORG,90'], 'sius.csv', {
    type: 'text/csv',
  }),
) {
  const sius = wrapper
    .findAllComponents({ name: 'QRadio' })
    .find((radio) => radio.props('val') === 'sius')
  await sius?.vm.$emit('update:modelValue', 'sius')
  await wrapper.get('#import-default-category').setValue(defaultCategory)
  await wrapper.findComponent({ name: 'QFile' }).vm.$emit('update:modelValue', file)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

function mountPage() {
  return mountWithDefaults(ResultImport)
}

describe('ResultImport', () => {
  beforeEach(() => {
    profile.features = [siusImportFeature]
    vi.resetAllMocks()
    resetStoreMock()
    route.params = { id: '1' }
    mocks.getCompetition.mockResolvedValue({
      ...fakeCompetition,
      permissions: { update: true },
    })
    mocks.getAllReferenceItems.mockImplementation(async (endpoint: string) =>
      endpoint === 'categories/' ? [category] : [organization],
    )
    mocks.getCompetitionResultTypes.mockResolvedValue([])
    mocks.getCompetitionRawResults.mockResolvedValue([])
    mocks.searchResultImportAthletes.mockResolvedValue([athlete])
  })

  it('hides the import form when update permission or edit mode is unavailable', async () => {
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('result_import.permission_denied')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('previews valid spreadsheet rows without persisting result data', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.createImportedResult.mockResolvedValue({ id: 8 })
    const wrapper = mountPage()
    await flushPromises()

    await wrapper.findComponent({ name: 'QFile' }).vm.$emit(
      'update:modelValue',
      new File(['category,sport_id,organization,result\nSenior,123,ORG,90'], 'results.csv', {
        type: 'text/csv',
      }),
    )
    const dryRun = wrapper
      .findAllComponents({ name: 'QCheckbox' })
      .find((checkbox) => checkbox.props('label') === 'result_import.dry_run')
    expect(dryRun?.props('disable')).toBe(false)
    await dryRun!.trigger('click')
    expect(dryRun?.props('modelValue')).toBe(true)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(mocks.searchResultImportAthletes).toHaveBeenCalledWith({ sport_id: '123' })
    expect(mocks.createImportedResult).toHaveBeenCalledWith(
      expect.objectContaining({
        athlete: 4,
        category: 2,
        competition: 1,
        dry_run: true,
        result: '90',
      }),
    )
    expect(wrapper.text()).toContain('result_import.previewed')
    expect(wrapper.text()).toContain('result_import.show_results')
  })

  it('previews supplied Pelias rows using the same result validation', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.createImportedResult.mockResolvedValue({ id: 8 })
    const wrapper = mountWithDefaults(ResultImport, {
      props: {
        competitionId: 1,
        sourceDryRun: true,
        sourceRows: [{ category: 'Senior', sport_id: '123', organization: 'ORG', result: '90' }],
      },
    })

    await flushPromises()
    expect(wrapper.findComponent({ name: 'QFile' }).exists()).toBe(false)
    const preview = wrapper
      .findAllComponents({ name: 'QCheckbox' })
      .find((checkbox) => checkbox.props('label') === 'result_import.dry_run')
    expect(preview?.props('disable')).toBe(true)
    expect(preview?.props('modelValue')).toBe(true)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(mocks.createImportedResult).toHaveBeenCalledWith(
      expect.objectContaining({ athlete: 4, competition: 1, category: 2, dry_run: true }),
    )
    expect(wrapper.text()).toContain('result_import.previewed')
  })

  it('keeps an explicitly disabled Pelias preview setting locked', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.createImportedResult.mockResolvedValue({ id: 8 })
    const wrapper = mountWithDefaults(ResultImport, {
      props: {
        competitionId: 1,
        sourceDryRun: false,
        sourceRows: [{ category: 'Senior', sport_id: '123', organization: 'ORG', result: '90' }],
      },
    })
    await flushPromises()
    const preview = wrapper
      .findAllComponents({ name: 'QCheckbox' })
      .find((checkbox) => checkbox.props('label') === 'result_import.dry_run')
    expect(preview?.props('disable')).toBe(true)
    expect(preview?.props('modelValue')).toBe(false)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(mocks.createImportedResult).toHaveBeenCalledWith(
      expect.objectContaining({ dry_run: false }),
    )
  })

  it('opens the original imported fields from a row or its status button', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.getCompetitionResultTypes.mockResolvedValue([partialType])
    mocks.createImportedResult.mockResolvedValue({ id: 8 })
    const wrapper = mountWithDefaults(ResultImport, {
      props: {
        competitionId: 1,
        sourceRows: [
          {
            category: 'Senior',
            sport_id: '123',
            first_name: 'Original',
            last_name: 'Name',
            organization: 'ORG',
            result: '90',
            'part-1': '9.5',
            custom_field: 'Extra value',
          },
        ],
      },
    })
    await flushPromises()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('tbody').text()).toContain('Ada Example')
    await wrapper.get('tbody tr').trigger('click')
    expect(document.body.textContent).toContain('result_import.row_details')
    expect(document.body.textContent).toContain('Original')
    expect(document.body.textContent).toContain('part-1')
    expect(document.body.textContent).toContain('9.5')
    expect(document.body.textContent).toContain('custom_field')
    expect(document.body.textContent).toContain('Extra value')
    const close = [...document.body.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('results.close'),
    )
    close?.click()
    await flushPromises()
    expect(document.body.textContent).not.toContain('Extra value')
    expect(wrapper.get('tbody button').attributes('aria-label')).toBe('result_import.open_row')
    await wrapper.get('tbody button').trigger('click')
    expect(document.body.textContent).toContain('Extra value')
  })

  it.each(['Enter', ' '])('opens a focused imported row with %s', async (key) => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.createImportedResult.mockResolvedValue({ id: 8 })
    const wrapper = mountWithDefaults(ResultImport, {
      props: {
        competitionId: 1,
        sourceRows: [{ category: 'Senior', sport_id: '123', organization: 'ORG', result: '90' }],
      },
    })
    await flushPromises()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    const row = wrapper.get('tbody tr')
    expect(row.attributes('tabindex')).toBe('0')
    await row.get('button').trigger('keydown', { key })
    expect(document.body.textContent).not.toContain('result_import.row_details')
    await row.trigger('keydown', { key })
    expect(document.body.textContent).toContain('result_import.row_details')
  })

  it('shows team members while pending and keeps unresolved members on failed rows', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.getAllReferenceItems.mockImplementation(async (endpoint: string) =>
      endpoint === 'categories/' ? [category, teamCategory] : [organization],
    )
    let resolve!: (value: (typeof athlete)[]) => void
    mocks.searchResultImportAthletes.mockImplementation(({ sport_id }: { sport_id: string }) => {
      if (sport_id === '123')
        return new Promise((done) => {
          resolve = done
        })
      if (sport_id === '456') return Promise.resolve([])
      return Promise.resolve([{ ...athlete, id: 6, first_name: 'Lee', last_name: 'Member' }])
    })
    mocks.createImportedResult.mockResolvedValue({ id: 8 })
    const wrapper = mountWithDefaults(ResultImport, {
      props: {
        competitionId: 1,
        sourceRows: [
          {
            category: 'Team',
            team_name: 'First team',
            team_members: '123&456',
            organization: 'ORG',
            result: '80',
          },
          {
            category: 'Team',
            team_name: 'Second team',
            sport_id_a: '789',
            first_name_a: 'Imported',
            last_name_a: 'Person',
            sport_id_b: '456',
            first_name_b: 'Missing',
            last_name_b: 'Member',
            organization: 'ORG',
            result: '85',
            'part-2': '7',
          },
          {
            category: 'Senior',
            sport_id: '789',
            organization: 'ORG',
            result: '90',
          },
        ],
      },
    })
    await flushPromises()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    let rows = wrapper.findAll('tbody tr')
    expect(rows[0]!.text()).toContain('First team')
    expect(rows[0]!.text()).toContain('123')
    expect(rows[1]!.text()).toContain('Imported Person')
    expect(rows[1]!.text()).toContain('Missing Member')
    expect(rows[1]!.text()).toContain('result_import.pending')
    await rows[1]!.trigger('click')
    expect(document.body.textContent).toContain('part-2')
    const close = [...document.body.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('results.close'),
    )
    close?.click()
    resolve([athlete])
    await flushPromises()
    rows = wrapper.findAll('tbody tr')
    expect(rows[0]!.text()).toContain('Ada Example')
    expect(rows[0]!.text()).toContain('456')
    expect(rows[0]!.text()).toContain('result_import.failed')
    expect(rows[1]!.text()).toContain('Lee Member')
    expect(rows[1]!.text()).toContain('Missing Member')
    expect(rows[1]!.text()).toContain('result_import.failed')
    expect(rows[2]!.text()).toContain('789')
    expect(rows[2]!.text()).toContain('Lee Member')
    await rows[0]!.get('button').trigger('click')
    expect(document.body.textContent).toContain('123&456')
  })

  it('does not save a result when the importer is unmounted during athlete lookup', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    let resolve!: (value: (typeof athlete)[]) => void
    mocks.searchResultImportAthletes.mockReturnValue(
      new Promise((done) => {
        resolve = done
      }),
    )
    const wrapper = mountWithDefaults(ResultImport, {
      props: {
        competitionId: 1,
        sourceDryRun: false,
        sourceRows: [{ category: 'Senior', sport_id: '123', organization: 'ORG', result: '90' }],
      },
    })
    await flushPromises()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    wrapper.unmount()
    resolve([athlete])
    await flushPromises()
    expect(mocks.createImportedResult).not.toHaveBeenCalled()
    expect(mocks.updateResult).not.toHaveBeenCalled()
  })

  it('updates a matching existing result instead of creating a duplicate', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.getCompetitionRawResults.mockResolvedValue([
      { id: 9, category: 2, athlete: 4, team: false },
    ])
    mocks.updateResult.mockResolvedValue({ id: 9 })
    const wrapper = mountPage()
    await flushPromises()

    await wrapper.findComponent({ name: 'QFile' }).vm.$emit(
      'update:modelValue',
      new File(['category,sport_id,organization,result\nSenior,123,ORG,90'], 'results.csv', {
        type: 'text/csv',
      }),
    )
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(mocks.updateResult).toHaveBeenCalledWith(
      9,
      expect.objectContaining({ athlete: 4, category: 2, competition: 1 }),
    )
    expect(mocks.createImportedResult).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('result_import.success')
  })

  it('creates a new external athlete only for a real import, not a preview', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.getAllReferenceItems.mockImplementation(async (endpoint: string) =>
      endpoint === 'categories/' ? [category] : [{ ...organization, external: true }],
    )
    mocks.searchResultImportAthletes.mockResolvedValue([])
    mocks.createExternalAthlete.mockResolvedValue(athlete)
    mocks.createImportedResult.mockResolvedValue({ id: 8 })
    const wrapper = mountPage()
    await flushPromises()

    await wrapper.findComponent({ name: 'QFile' }).vm.$emit(
      'update:modelValue',
      new File(
        ['category,first_name,last_name,organization,result\nSenior,Ada,Example,ORG,90'],
        'results.csv',
        {
          type: 'text/csv',
        },
      ),
    )
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(mocks.createExternalAthlete).toHaveBeenCalledWith({
      first_name: 'Ada',
      last_name: 'Example',
      organization: 3,
      gender: 'U',
    })
    expect(mocks.createImportedResult).toHaveBeenCalledWith(
      expect.objectContaining({ athlete: 4, dry_run: false }),
    )
  })

  it('reports the external-athlete limitation during dry-run preview', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.getAllReferenceItems.mockImplementation(async (endpoint: string) =>
      endpoint === 'categories/' ? [category] : [{ ...organization, external: true }],
    )
    mocks.searchResultImportAthletes.mockResolvedValue([])
    const wrapper = mountPage()
    await flushPromises()

    await wrapper.findComponent({ name: 'QFile' }).vm.$emit(
      'update:modelValue',
      new File(
        ['category,first_name,last_name,organization,result\nSenior,Ada,Example,ORG,90'],
        'results.csv',
        {
          type: 'text/csv',
        },
      ),
    )
    const dryRun = wrapper
      .findAllComponents({ name: 'QCheckbox' })
      .find((checkbox) => checkbox.props('label') === 'result_import.dry_run')
    await dryRun?.vm.$emit('update:modelValue', true)
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(mocks.createExternalAthlete).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('result_import.external_athlete_preview_unavailable')
    expect(wrapper.text()).toContain('result_import.athlete_not_found')
  })

  it('shows validation and API errors for rows without submitting invalid data', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    const wrapper = mountPage()
    await flushPromises()

    await wrapper.findComponent({ name: 'QFile' }).vm.$emit(
      'update:modelValue',
      new File(
        ['category,sport_id,organization,result\nSenior,123,ORG,not-a-score'],
        'results.csv',
        {
          type: 'text/csv',
        },
      ),
    )
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(mocks.createImportedResult).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('result_import.invalid_result')

    mocks.createImportedResult.mockRejectedValueOnce({
      isAxiosError: true,
      response: { data: { result: ['Rejected by server'] } },
    })
    await wrapper.findComponent({ name: 'QFile' }).vm.$emit(
      'update:modelValue',
      new File(['category,sport_id,organization,result\nSenior,123,ORG,90'], 'results.csv', {
        type: 'text/csv',
      }),
    )
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Rejected by server')
    expect(wrapper.text()).toContain('result_import.failed')
  })

  it('uses the selected default category for SIUS files', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.createImportedResult.mockResolvedValue({ id: 8 })
    const wrapper = mountPage()
    await flushPromises()

    await importSiusFile(wrapper, '2')

    expect(mocks.createImportedResult).toHaveBeenCalledWith(
      expect.objectContaining({ category: 2, athlete: 4 }),
    )
  })

  it('uses the selected default team category for SIUS files', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.getAllReferenceItems.mockImplementation(async (endpoint: string) =>
      endpoint === 'categories/' ? [teamCategory] : [organization],
    )
    mocks.createImportedResult.mockResolvedValue({ id: 8 })
    const wrapper = mountPage()
    await flushPromises()

    await importSiusFile(wrapper, '5')

    expect(mocks.createImportedResult).toHaveBeenCalledWith(
      expect.objectContaining({ category: 5, team: true, team_members: [] }),
    )
    const cells = wrapper.findAll('tbody tr')[0]!.findAll('td')
    expect(cells[1]!.text()).toBe('—')
    expect(cells[2]!.text()).toBe('—')
  })

  it('imports team members and associates the result with a team category', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.getAllReferenceItems.mockImplementation(async (endpoint: string) =>
      endpoint === 'categories/' ? [teamCategory] : [organization],
    )
    mocks.searchResultImportAthletes.mockImplementation(
      async ({ sport_id }: { sport_id: string }) => [
        { ...athlete, id: sport_id === '123' ? 4 : 5 },
      ],
    )
    mocks.createImportedResult.mockResolvedValue({ id: 8 })
    const wrapper = mountPage()
    await flushPromises()

    await wrapper
      .findComponent({ name: 'QFile' })
      .vm.$emit(
        'update:modelValue',
        new File(
          ['category,team_name,team_members,organization,result\nTeam,Example team,123&456,ORG,80'],
          'teams.csv',
          { type: 'text/csv' },
        ),
      )
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(mocks.createImportedResult).toHaveBeenCalledWith(
      expect.objectContaining({ team: true, team_members: [4, 5], last_name: 'Example team' }),
    )
    expect(wrapper.text()).toContain('result_import.success')
  })

  it('maps positions and dynamic partial result types to the API payload', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.getCompetitionResultTypes.mockResolvedValue([partialType])
    mocks.createImportedResult.mockResolvedValue({ id: 8 })
    const wrapper = mountPage()
    await flushPromises()

    await wrapper
      .findComponent({ name: 'QFile' })
      .vm.$emit(
        'update:modelValue',
        new File(
          [
            'category,sport_id,organization,result,position,position_pre,info,part-1\nSenior,123,ORG,90,1,2,Imported,9.5',
          ],
          'results.csv',
          { type: 'text/csv' },
        ),
      )
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(mocks.createImportedResult).toHaveBeenCalledWith(
      expect.objectContaining({
        info: 'Imported',
        position: 1,
        position_pre: 2,
        partial: [{ type: 7, order: 1, decimals: 1, value: '9.5' }],
      }),
    )
  })

  it('rejects unsupported files before parsing', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    const wrapper = mountPage()
    await flushPromises()
    await wrapper
      .findComponent({ name: 'QFile' })
      .vm.$emit('update:modelValue', new File(['invalid'], 'results.txt'))
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('result_import.invalid_file')
    expect(mocks.createImportedResult).not.toHaveBeenCalled()
  })

  it('rejects a SIUS import that is not a CSV file', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    const wrapper = mountPage()
    await flushPromises()
    await importSiusFile(wrapper, '2', new File(['invalid'], 'results.xlsx'))
    expect(wrapper.get('[role="alert"]').text()).toContain('sius.invalid_file')
    expect(mocks.createImportedResult).not.toHaveBeenCalled()
  })

  it('offers only the spreadsheet import when no feature adds a format', async () => {
    profile.features = []
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.findAllComponents({ name: 'QRadio' })).toHaveLength(0)
    expect(wrapper.find('#import-default-category').exists()).toBe(false)
  })

  it('allows retry after the competition reference data fails to load', async () => {
    mocks.getCompetition.mockRejectedValueOnce(new AxiosError('offline'))
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('result_import.load_error')

    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(mocks.getCompetition).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('result_import.permission_denied')
  })
})
