import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'
import { mockUserStatus, resetStoreMock, setMockEditMode, setMockUser } from '../support/stores'
import { authenticatedUser, staffUser, unauthenticatedUser } from '../fixtures/users'
import type { CompetitionResult } from '@/services/kiti/results'
import type { components } from '@/services/kiti/schema'

const { getResults, getLayout, patchStatus } = vi.hoisted(() => ({
  getResults: vi.fn(),
  getLayout: vi.fn(),
  patchStatus: vi.fn(),
}))
vi.mock('@/services/kiti/results', () => ({
  getCompetitionResults: getResults,
  patchResultStatus: patchStatus,
}))
vi.mock('@/services/kiti/competitions', () => ({ getCompetitionLayout: getLayout }))
import CompetitionResults from '@/components/CompetitionResults.vue'

const result: CompetitionResult = {
  id: 1,
  athlete: null,
  first_name: 'Ada',
  last_name: 'Example',
  team_members: [],
  organization: 'ABC',
  category: 'W',
  elimination_category: null,
  result: '123.45',
  decimals: 1,
  position: 1,
  partial: [],
  record: [],
  approved: true,
}
const field = (
  id: number,
  block: number,
  row: number,
  col: number,
  name: string,
  label = '',
): components['schemas']['CompetitionLayout'] => ({
  id,
  type: 4,
  block,
  row,
  col,
  name,
  label,
  permissions: {},
})

enableAutoUnmount(afterEach)
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
describe('CompetitionResults', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockLocale.value = 'en'
    resetStoreMock()
    getResults.mockResolvedValue([result])
    getLayout.mockResolvedValue([])
    patchStatus.mockResolvedValue({ approved: true, public: true })
  })

  it('displays category groups, teams, records, result codes and unconfirmed results', async () => {
    getResults.mockResolvedValueOnce([
      {
        ...result,
        id: 2,
        position: 2,
        category: 'W (air)',
        elimination_category: 'Open',
        approved: false,
        result_code: 'DNF',
        record: [{ id: 1, level: 'NR', category: 'W', date_end: null, approved: false }],
      },
      {
        ...result,
        id: 3,
        team: true,
        first_name: '',
        last_name: 'ABC',
        result: null,
        result_code: 'DNS',
        team_members: [{ id: 7, first_name: 'Lee', last_name: 'Example' }],
      },
      result,
    ])
    const wrapper = mountWithDefaults(CompetitionResults, { props: { competitionId: 1 } })
    await flushPromises()
    expect(getResults).toHaveBeenCalledWith(1)
    expect(wrapper.findAll('h3').map((item) => item.text())).toEqual(['Open', 'W'])
    expect(wrapper.text()).toContain('DNF (123,5)')
    expect(wrapper.text()).toContain('(NR W)')
    expect(wrapper.text()).toContain('results.unconfirmed')
    expect(wrapper.text()).toContain('results.team')
    expect(wrapper.text()).toContain('Lee Example')
    expect(wrapper.text()).toContain('DNS')
    expect(wrapper.findAll('tbody')[1]!.findAll('tr')[0]!.text()).toContain('Ada')
  })

  it('shows loading, empty and retryable errors', async () => {
    let resolve!: (value: CompetitionResult[]) => void
    getResults.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    const wrapper = mountWithDefaults(CompetitionResults, { props: { competitionId: 1 } })
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('results.loading')
    resolve([])
    await flushPromises()
    expect(wrapper.text()).toContain('results.empty')
    getResults.mockRejectedValueOnce(new Error('Forbidden'))
    await wrapper.setProps({ competitionId: 2 })
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('results.error')
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Ada Example')
  })

  it('reloads by locale and ignores stale requests and unmounted responses', async () => {
    let resolve!: (value: CompetitionResult[]) => void
    getResults.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    getResults.mockResolvedValueOnce([{ ...result, first_name: 'Uusi' }])
    const wrapper = mountWithDefaults(CompetitionResults, { props: { competitionId: 1 } })
    mockLocale.value = 'fi'
    await flushPromises()
    resolve([result])
    await flushPromises()
    expect(wrapper.text()).toContain('Uusi')
    expect(wrapper.text()).not.toContain('Ada')
    wrapper.unmount()
  })

  it('waits for user loading and refreshes when permissions change', async () => {
    mockUserStatus.value = 'loading'
    const wrapper = mountWithDefaults(CompetitionResults, { props: { competitionId: 1 } })
    expect(getResults).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('results.loading')
    mockUserStatus.value = 'ready'
    await flushPromises()
    expect(getResults).toHaveBeenCalledTimes(1)
    setMockUser(staffUser)
    await flushPromises()
    expect(getResults).toHaveBeenCalledTimes(2)
  })

  it('updates individual result status and reports failed updates', async () => {
    setMockUser(staffUser)
    setMockEditMode(true)
    getResults.mockResolvedValueOnce([{ ...result, approved: false, public: false }])
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, canUpdate: true },
    })
    await flushPromises()

    const publish = wrapper
      .findAll('button')
      .find((button) => button.attributes('aria-label') === 'results.publish_for')
    expect(publish).toBeDefined()
    expect(
      wrapper
        .findAll('button')
        .some((button) => button.attributes('aria-label') === 'results.approve_for'),
    ).toBe(false)
    patchStatus.mockResolvedValueOnce({ approved: false, public: true })
    await publish!.trigger('click')
    await flushPromises()
    expect(patchStatus).toHaveBeenCalledWith(1, { public: true })
    expect(document.body.textContent).not.toContain('results.close')
    expect(
      wrapper
        .findAll('button')
        .some((button) => button.attributes('aria-label') === 'results.approve_for'),
    ).toBe(true)
    expect(
      wrapper
        .findAll('button')
        .some((button) => button.attributes('aria-label') === 'results.unpublish_for'),
    ).toBe(true)

    patchStatus.mockRejectedValueOnce(new Error('Forbidden'))
    const unpublish = wrapper
      .findAll('button')
      .find((button) => button.attributes('aria-label') === 'results.unpublish_for')
    await unpublish!.trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('results.action_error')
  })

  it('approves all results of member club athletes, leaving athletes without an organization', async () => {
    setMockUser(staffUser)
    setMockEditMode(true)
    const athlete = (id: number, organization_info: { external: boolean } | null) =>
      ({
        id,
        first_name: 'Ada',
        last_name: 'Example',
        organization_info,
      }) as unknown as NonNullable<CompetitionResult['athlete']>
    getResults.mockResolvedValue([
      { ...result, approved: false, public: true, athlete: athlete(7, { external: false }) },
      { ...result, id: 2, approved: false, public: true, athlete: athlete(8, null) },
    ])
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, canUpdate: true, competitionLocked: false },
    })
    await flushPromises()

    await wrapper
      .findAllComponents({ name: 'QBtn' })
      .find((button) => button.props('label') === 'results.approve_all')!
      .trigger('click')
    await flushPromises()
    expect(patchStatus).toHaveBeenCalledExactlyOnceWith(1, { approved: true })
  })

  it('offers result editing only to authorized users in edit mode when unlocked', async () => {
    setMockUser(staffUser)
    setMockEditMode(true)
    getResults.mockResolvedValue([{ ...result, approved: false }])
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, canUpdate: true, competitionLocked: false },
    })
    await flushPromises()
    const edit = wrapper
      .findAllComponents({ name: 'QBtn' })
      .find((button) => button.props('label') === 'result_edit.edit')
    expect(edit?.props('to')).toEqual({ name: 'result-edit', params: { id: 1 } })

    await wrapper.setProps({ competitionLocked: true })
    expect(
      wrapper
        .findAllComponents({ name: 'QBtn' })
        .some((button) => button.props('label') === 'result_edit.edit'),
    ).toBe(true)
    setMockUser({
      ...staffUser,
      is_staff: false,
      is_superuser: false,
      sport_manager: [],
      area_manager: [],
    })
    await flushPromises()
    expect(
      wrapper
        .findAllComponents({ name: 'QBtn' })
        .some((button) => button.props('label') === 'result_edit.edit'),
    ).toBe(false)
    await wrapper.setProps({ competitionLocked: false })
    expect(
      wrapper
        .findAllComponents({ name: 'QBtn' })
        .some((button) => button.props('label') === 'result_edit.edit'),
    ).toBe(true)
  })

  it('hides editing of approved results from managers without approval rights', async () => {
    setMockUser({
      ...staffUser,
      is_staff: false,
      is_superuser: false,
      sport_manager: [],
      area_manager: [],
    })
    setMockEditMode(true)
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, canUpdate: true, competitionLocked: false },
    })
    await flushPromises()
    expect(
      wrapper
        .findAllComponents({ name: 'QBtn' })
        .some((button) => button.props('label') === 'result_edit.edit'),
    ).toBe(false)
  })

  it('only allows area managers to approve results for area competitions', async () => {
    setMockUser({ ...staffUser, is_staff: false, area_manager: [10] })
    setMockEditMode(true)
    getResults.mockResolvedValueOnce([{ ...result, approved: false, public: true }])
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: {
        competitionId: 1,
        organizationId: 10,
        areaCompetition: true,
        competitionLocked: false,
      },
    })
    await flushPromises()
    const approve = wrapper
      .findAll('button')
      .find((button) => button.attributes('aria-label') === 'results.approve_for')
    expect(approve).toBeDefined()
    patchStatus.mockResolvedValueOnce({ approved: true, public: true })
    await approve!.trigger('click')
    await flushPromises()
    expect(patchStatus).toHaveBeenCalledWith(1, { approved: true })

    await wrapper.setProps({ areaCompetition: false })
    expect(
      wrapper
        .findAll('button')
        .some((button) => button.attributes('aria-label') === 'results.approve_for'),
    ).toBe(false)
  })

  it('publishes eligible results in bulk through the status endpoint', async () => {
    setMockUser(staffUser)
    setMockEditMode(true)
    getResults.mockResolvedValueOnce([
      { ...result, approved: false, public: false },
      { ...result, id: 2, approved: false, public: false },
    ])
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, canUpdate: true },
    })
    await flushPromises()
    const publishAll = wrapper
      .findAll('button')
      .find((button) => button.text() === 'results.publish_all')
    expect(publishAll).toBeDefined()
    await publishAll!.trigger('click')
    await flushPromises()
    expect(patchStatus).toHaveBeenNthCalledWith(1, 1, { public: true })
    expect(patchStatus).toHaveBeenNthCalledWith(2, 2, { public: true })
  })

  it('handles missing categories, zero scores and current approved records', async () => {
    getResults.mockResolvedValueOnce([
      {
        ...result,
        category: null,
        position: null,
        result: '0',
        result_code: '',
        record: [
          { id: 1, level: 'NR', category: 'W', date_end: null, approved: true },
          { id: 2, level: 'NR', category: 'W', date_end: null, approved: true },
          { id: 3, level: 'OLD', category: 'W', date_end: '2020-01-01', approved: true },
        ],
      },
    ])
    const wrapper = mountWithDefaults(CompetitionResults, { props: { competitionId: 1 } })
    await flushPromises()
    expect(wrapper.find('h3').text()).toBe('results.no_category')
    expect(wrapper.find('tbody').text()).toContain('0,0')
    expect(wrapper.find('tbody').text()).toContain('NR W')
    expect(wrapper.find('tbody').text()).not.toContain('OLD')
    expect(wrapper.find('tbody').text().match(/NR W/g)).toHaveLength(1)
  })

  it('renders configured blocks, partial rows and final limits in position order', async () => {
    getLayout.mockResolvedValueOnce([
      field(1, 0, 1, 0, 'nolimit', 'preliminary'),
      field(2, 0, 1, 1, 'fin', 'final'),
      field(3, 1, 1, 1, 'position', '#'),
      field(4, 1, 1, 2, 'athlete'),
      field(5, 1, 1, 3, 'part-1', 'Series'),
      field(6, 1, 2, 3, 'fin-1'),
      field(7, 2, 1, 1, 'position', '#'),
      field(8, 2, 1, 2, 'athlete'),
      field(9, 2, 1, 3, 'fin-1', 'Final'),
    ])
    const partial = [
      {
        id: 1,
        type: { id: 1, name: 'Series', abbreviation: 'part' },
        order: 1,
        value: '97.5',
        decimals: 1,
      },
      {
        id: 2,
        type: { id: 2, name: 'Final', abbreviation: 'fin' },
        order: 1,
        value: '12',
        decimals: 0,
      },
    ]
    getResults.mockResolvedValueOnce([
      { ...result, id: 2, position: 2, position_pre: 1, first_name: 'First', partial },
      { ...result, id: 3, position: 1, position_pre: 2, first_name: 'Winner', partial },
    ])
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, layoutType: 4 },
    })
    await flushPromises()
    expect(getLayout).toHaveBeenCalledWith(4)
    expect(wrapper.findAll('h4')).toHaveLength(0)
    const tables = wrapper.findAll('table')
    expect(tables[0]!.findAll('tbody tr')[0]!.text()).toContain('First')
    expect(tables[0]!.text()).toContain('97,5')
    expect(tables[0]!.text()).toContain('12')
    expect(tables[1]!.findAll('tbody tr')).toHaveLength(1)
    expect(tables[1]!.text()).toContain('Winner')
  })

  it('sorts configured result columns with keyboard-operable headers', async () => {
    getLayout.mockResolvedValueOnce([
      field(1, 0, 1, 0, 'nolimit', 'preliminary'),
      field(2, 1, 1, 1, 'position', '#'),
      field(3, 1, 1, 2, 'athlete'),
    ])
    getResults.mockResolvedValueOnce([
      { ...result, id: 2, first_name: 'Zoe', position: 1 },
      { ...result, id: 3, first_name: 'Ada', position: 2 },
    ])
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, layoutType: 4 },
    })
    await flushPromises()
    const athleteHeader = wrapper
      .findAll('thead button')
      .find((button) => button.text().includes('results.athlete'))
    expect(athleteHeader).toBeDefined()
    expect(wrapper.find('thead th[aria-sort="ascending"]').exists()).toBe(true)
    await athleteHeader!.trigger('click')
    expect(wrapper.findAll('tbody tr').map((row) => row.text())).toEqual(
      expect.arrayContaining([expect.stringContaining('Ada'), expect.stringContaining('Zoe')]),
    )
    expect(wrapper.findAll('tbody tr')[0]!.text()).toContain('Ada')
    expect(athleteHeader!.element.closest('th')?.getAttribute('aria-sort')).toBe('ascending')
    await athleteHeader!.trigger('click')
    expect(wrapper.findAll('tbody tr')[0]!.text()).toContain('Zoe')
    expect(athleteHeader!.element.closest('th')?.getAttribute('aria-sort')).toBe('descending')
  })

  it('downloads the authenticated media-results export', async () => {
    setMockUser(authenticatedUser)
    const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:results')
    const revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })
    getResults.mockResolvedValueOnce([
      { ...result, position: 1, category: 'W (air)' },
      {
        ...result,
        id: 2,
        first_name: 'Lee',
        last_name: 'Runner',
        position: 2,
        category: 'M',
      },
    ])
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, competitionName: 'Media meet' },
    })
    await flushPromises()
    const exportButton = wrapper
      .findAllComponents({ name: 'QBtn' })
      .find((button) => button.props('label') === 'results.media_results')
    expect(exportButton).toBeDefined()
    await exportButton!.trigger('click')
    const blob = createObjectURL.mock.calls[0]?.[0]
    expect(blob).toBeInstanceOf(Blob)
    expect(await blob!.text()).toContain('Media meet, results.category W: 1) Ada Example ABC 123,5')
    expect(await blob!.text()).toContain('Media meet, results.category M: 2) Lee Runner ABC 123,5')
    expect(click).toHaveBeenCalledOnce()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:results')
  })

  it('only shows media-results export for a ready authenticated user', async () => {
    setMockUser(unauthenticatedUser)
    const wrapper = mountWithDefaults(CompetitionResults, { props: { competitionId: 1 } })
    const exportButton = () =>
      wrapper
        .findAllComponents({ name: 'QBtn' })
        .find((button) => button.props('label') === 'results.media_results')
    await flushPromises()
    expect(exportButton()).toBeUndefined()
    setMockUser(authenticatedUser)
    await flushPromises()
    expect(exportButton()).toBeDefined()
    mockUserStatus.value = 'error'
    await flushPromises()
    expect(exportButton()).toBeUndefined()
  })

  it('opens details by clicking a result row without intercepting team-member links', async () => {
    getResults.mockResolvedValueOnce([
      {
        ...result,
        team: true,
        team_members: [{ id: 7, first_name: 'Lee', last_name: 'Example' }],
      },
    ])
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1 },
      global: { stubs: { RouterLink: { template: '<a href="#" @click.prevent><slot /></a>' } } },
    })
    await flushPromises()
    await wrapper.get('tbody a').trigger('click')
    expect(document.body.textContent).not.toContain('results.close')
    await wrapper.get('tbody td').trigger('click')
    expect(document.body.textContent).toContain('results.close')
    expect(document.body.textContent).toContain('Lee Example')
  })

  it.each(['Enter', ' '])(
    'opens a focused result row with %s without intercepting links',
    async (key) => {
      getResults.mockResolvedValueOnce([
        {
          ...result,
          team: true,
          team_members: [{ id: 7, first_name: 'Lee', last_name: 'Example' }],
        },
      ])
      const wrapper = mountWithDefaults(CompetitionResults, {
        props: { competitionId: 1 },
        global: { stubs: { RouterLink: { template: '<a href="#"><slot /></a>' } } },
      })
      await flushPromises()
      const row = wrapper.get('tbody tr')
      expect(row.attributes('tabindex')).toBe('0')
      await row.get('a').trigger('keydown', { key })
      expect(document.body.textContent).not.toContain('results.close')
      await row.trigger('keydown', { key })
      expect(document.body.textContent).toContain('results.close')
    },
  )

  it('opens result details with ordered block rows and closes them', async () => {
    getLayout.mockResolvedValueOnce([
      field(1, 0, 1, 0, 'nolimit', 'preliminary'),
      field(2, 1, 1, 1, 'athlete'),
      field(3, 1, 1, 2, 'detail'),
      { ...field(4, 1, 2, 1, 'part-1', 'Series B'), order: 2 },
      { ...field(5, 1, 2, 2, 'result', 'Total'), order: 1 },
    ])
    getResults.mockResolvedValueOnce([
      {
        ...result,
        info: 'Note',
        partial: [
          {
            id: 1,
            type: { id: 1, name: 'Series', abbreviation: 'part' },
            order: 1,
            value: '9',
            decimals: 0,
          },
        ],
      },
    ])
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, layoutType: 4 },
    })
    await flushPromises()
    const button = wrapper.find('tbody button')
    expect(button.attributes('aria-label')).toBe('results.details: Ada Example')
    await button.trigger('click')
    const body = document.body.textContent ?? ''
    expect(body).toContain('Ada')
    expect(body).toContain('Note')
    expect(body.indexOf('Total')).toBeLessThan(body.indexOf('Series B'))
    expect(body).toContain('123,5')
    const close = [...document.querySelectorAll('button')].find((item) =>
      item.textContent?.includes('results.close'),
    )
    close?.click()
    await flushPromises()
    expect(document.body.textContent).not.toContain('Series B')
  })

  it('shows team members and translated block titles in team result details', async () => {
    getLayout.mockResolvedValueOnce([
      field(1, 0, 1, 0, 'nolimit', 'preliminary'),
      field(2, 1, 1, 1, 'athlete'),
      field(3, 1, 1, 2, 'detail'),
      { ...field(4, 1, 2, 1, 'result'), order: 1 },
      field(5, 0, 1, 1, 'fin', 'Finals'),
      { ...field(6, 2, 2, 1, 'fin-1', 'Final score'), order: 1 },
    ])
    getResults.mockResolvedValueOnce([
      {
        ...result,
        team: true,
        last_name: 'ABC',
        approved: false,
        organization: null,
        category: null,
        position: null,
        team_members: [{ id: 7, first_name: 'Lee', last_name: 'Example' }],
      },
    ])
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, layoutType: 4 },
    })
    await flushPromises()
    await wrapper.find('tbody button').trigger('click')
    const body = document.body.textContent ?? ''
    expect(body).toContain('results.team: ABC')
    expect(body).toContain('Lee Example')
    expect(body).toContain('results.preliminary')
    expect(body).not.toContain('results.final')
    expect(body).not.toContain('Final score')
    expect(body).toContain('results.unconfirmed')
  })

  it('reports layout errors and retries without showing a misleading fallback', async () => {
    getLayout.mockRejectedValueOnce(new Error('offline'))
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, layoutType: 4 },
    })
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('results.layout_error')
    expect(wrapper.find('table').exists()).toBe(false)
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.find('table').exists()).toBe(true)
  })

  it('omits blocks with no eligible rows even when final partial results exist', async () => {
    getLayout.mockResolvedValueOnce([
      field(1, 0, 1, 0, 'nolimit', 'preliminary'),
      field(2, 0, 1, 2, 'fin', 'final'),
      field(3, 1, 1, 1, 'athlete'),
      field(4, 2, 1, 1, 'athlete'),
    ])
    const partial = [
      { id: 1, type: { id: 1, name: 'Final', abbreviation: 'fin' }, order: 1, value: '12' },
    ]
    getResults.mockResolvedValueOnce([
      { ...result, result_code: 'DNS', partial },
      { ...result, id: 2, result_code: '', position: null, partial },
    ])
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, layoutType: 4 },
    })
    await flushPromises()
    expect(wrapper.findAll('table')).toHaveLength(1)
    expect(wrapper.findAll('tbody tr')).toHaveLength(2)
    expect(wrapper.findAll('h4')).toHaveLength(0)
  })

  it('omits empty categories and shows the empty state when all categories are empty', async () => {
    getLayout.mockResolvedValue([field(1, 0, 1, 1, 'fin', 'final'), field(2, 1, 1, 1, 'athlete')])
    const partial = [
      { id: 1, type: { id: 1, name: 'Final', abbreviation: 'fin' }, order: 1, value: '12' },
    ]
    const excluded = { ...result, result_code: 'DNF', partial }
    getResults.mockResolvedValueOnce([
      excluded,
      { ...result, id: 2, category: 'M', first_name: 'Eligible', partial },
    ])
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, layoutType: 4 },
    })
    await flushPromises()
    expect(wrapper.findAll('h3').map((heading) => heading.text())).toEqual(['M'])
    expect(wrapper.findAll('table')).toHaveLength(1)
    expect(wrapper.find('table').text()).toContain('Eligible')

    getResults.mockResolvedValueOnce([excluded])
    await wrapper.setProps({ competitionId: 2 })
    await flushPromises()
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.find('h3').exists()).toBe(false)
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('results.empty')
  })

  it('omits empty partial columns and unavailable final blocks, preserving role visibility hints', async () => {
    getLayout.mockResolvedValueOnce([
      field(1, 0, 1, 0, 'nolimit', 'preliminary'),
      field(2, 0, 1, 2, 'fin', 'final'),
      field(3, 1, 1, 1, 'athlete'),
      { ...field(4, 1, 1, 2, 'part-1', 'Series'), hide: 'md' },
      field(5, 1, 1, 3, 'fin-1', 'Final'),
      field(6, 2, 1, 1, 'athlete'),
    ])
    getResults.mockResolvedValueOnce([
      {
        ...result,
        category: 'W (air)',
        elimination_category: 'Open',
        partial: [
          { id: 1, type: { id: 1, name: 'Series', abbreviation: 'part' }, order: 1, text: 'Ready' },
        ],
      },
    ])
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, layoutType: 4 },
    })
    await flushPromises()
    expect(wrapper.findAll('table')).toHaveLength(1)
    expect(wrapper.text()).toContain('Ready')
    expect(wrapper.text()).toContain('W (air)')
    expect(wrapper.find('th.from-md').text()).toContain('Series')
    expect(wrapper.text()).not.toContain('Final')
  })

  it('ignores a stale layout when the competition changes', async () => {
    let resolve!: (value: components['schemas']['CompetitionLayout'][]) => void
    getLayout.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, layoutType: 4 },
    })
    getResults.mockResolvedValue([{ ...result, first_name: 'New' }])
    await wrapper.setProps({ competitionId: 2, layoutType: 5 })
    await flushPromises()
    resolve([field(1, 0, 1, 0, 'nolimit', 'Old')])
    await flushPromises()
    expect(wrapper.text()).toContain('New')
    expect(wrapper.text()).not.toContain('Old')
  })

  it('orders silhouette results by class before position', async () => {
    const partial = (text: string) => [
      {
        id: 1,
        type: { id: 1, name: 'Class', abbreviation: 'luokitus' },
        order: 1,
        text,
      },
    ]
    getResults.mockResolvedValueOnce([
      { ...result, id: 1, first_name: 'Class B', position: 1, partial: partial('B') },
      { ...result, id: 2, first_name: 'Class A', position: 2, partial: partial('A') },
    ])
    const wrapper = mountWithDefaults(CompetitionResults, {
      props: { competitionId: 1, layoutType: 1, sportId: 6 },
    })
    await flushPromises()
    expect(wrapper.findAll('tbody tr')[0]!.text()).toContain('Class A')
    expect(wrapper.findAll('tbody tr')[1]!.text()).toContain('Class B')
  })
})
