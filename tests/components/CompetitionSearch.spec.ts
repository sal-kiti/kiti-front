import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeCompetition } from '../fixtures/competitions'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'

const route = reactive<{ query: Record<string, string | string[]> }>({ query: {} })
const { getCompetitions, getCompetitionLevels, getSports, getCompetitionTypes } = vi.hoisted(
  () => ({
    getCompetitions: vi.fn(),
    getCompetitionLevels: vi.fn(),
    getSports: vi.fn(),
    getCompetitionTypes: vi.fn(),
  }),
)
const push = vi.fn(async (location: { query?: Record<string, string> }) => {
  if (location.query) route.query = location.query
})
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push }) }))
vi.mock('@/services/kiti/competitions', () => ({
  getCompetitions,
  getCompetitionLevels,
  getSports,
  getCompetitionTypes,
}))
import CompetitionSearch from '@/pages/CompetitionSearch.vue'

enableAutoUnmount(afterEach)

function mountPage() {
  return mountWithDefaults(CompetitionSearch, {
    global: {
      stubs: { RouterLink: { name: 'RouterLink', props: ['to'], template: '<a><slot /></a>' } },
    },
  })
}

describe('CompetitionSearch', () => {
  beforeEach(() => {
    route.query = {}
    vi.resetAllMocks()
    mockLocale.value = 'en'
    getCompetitions.mockResolvedValue({ count: 1, results: [fakeCompetition] })
    getCompetitionLevels.mockResolvedValue([
      { id: 1, name: 'Open' },
      { id: 2, name: 'National' },
    ])
    getSports.mockResolvedValue([
      { id: 1, name: 'Shooting' },
      { id: 2, name: 'Other' },
    ])
    getCompetitionTypes.mockResolvedValue([
      { id: 3, name: 'Rifle' },
      { id: 4, name: 'Pistol' },
    ])
  })

  it('reloads translated filters and current results while retaining edited form values and page', async () => {
    route.query = { load: '1', sport: '1', type: '3', future: '1', search: 'saved' }
    getCompetitions.mockResolvedValue({ count: 26, results: [fakeCompetition] })
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.findAll('button').at(-1)!.trigger('click')
    await wrapper.get('.keyword-selection input[type="text"]').setValue('draft')
    getSports.mockResolvedValueOnce([
      { id: 1, name: 'Lajiryhmä' },
      { id: 2, name: 'Muu' },
    ])
    getCompetitionLevels.mockResolvedValueOnce([{ id: 1, name: 'Luokitus' }])
    getCompetitionTypes.mockResolvedValueOnce([{ id: 3, name: 'Kivääri' }])
    getCompetitions.mockResolvedValueOnce({
      count: 26,
      results: [{ ...fakeCompetition, name: 'Kilpailu' }],
    })
    mockLocale.value = 'fi'
    await flushPromises()
    expect(getCompetitions).toHaveBeenLastCalledWith({
      limit: 25,
      page: 2,
      search: 'saved',
      sport: [1],
      type: [3],
    })
    expect(getCompetitionTypes).toHaveBeenLastCalledWith(1)
    expect(wrapper.text()).toContain('Lajiryhmä')
    expect(wrapper.text()).toContain('Luokitus')
    expect(wrapper.text()).toContain('Kivääri')
    expect(wrapper.text()).toContain('Kilpailu')
    expect(
      wrapper.get<HTMLInputElement>('.keyword-selection input[type="text"]').element.value,
    ).toBe('draft')
    wrapper.unmount()
    mockLocale.value = 'en'
  })

  it('discards older-language filter responses and surfaces a failed refresh', async () => {
    let resolve!: (value: { id: number; name: string }[]) => void
    getSports.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    getSports.mockResolvedValueOnce([
      { id: 1, name: 'Uusi' },
      { id: 2, name: 'Muu' },
    ])
    const wrapper = mountPage()
    getCompetitionLevels.mockRejectedValueOnce(new Error('offline'))
    mockLocale.value = 'fi'
    await flushPromises()
    resolve([
      { id: 1, name: 'Old sport' },
      { id: 2, name: 'Other' },
    ])
    await flushPromises()
    expect(wrapper.get('.sport-selection').text()).toContain('Uusi')
    expect(wrapper.get('.sport-selection').text()).not.toContain('Old sport')
    expect(wrapper.get('[role="alert"]').text()).toContain('competition.levels_error')
    wrapper.unmount()
    mockLocale.value = 'en'
  })

  it('waits for submission, restores the search from the route and shows results', async () => {
    const wrapper = mountPage()
    expect(wrapper.text()).toContain('competition.search_prompt')
    expect(getCompetitions).not.toHaveBeenCalled()
    await wrapper.get('.keyword-selection input').setValue('test')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(push).toHaveBeenCalledWith({
      name: 'competition-search',
      query: { search: 'test', load: '1' },
    })
    expect(getCompetitions).toHaveBeenCalledWith({
      limit: 25,
      page: 1,
      search: 'test',
      until: new Date().toISOString().slice(0, 10),
    })
    expect(wrapper.text()).toContain('Test competition')
  })

  it('restores legacy searches with any truthy load marker', async () => {
    route.query = { load: 'true', search: 'saved' }
    const wrapper = mountPage()
    await flushPromises()
    expect(getCompetitions).toHaveBeenLastCalledWith({
      limit: 25,
      page: 1,
      search: 'saved',
      until: new Date().toISOString().slice(0, 10),
    })
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(push).not.toHaveBeenCalled()
    expect(getCompetitions).toHaveBeenLastCalledWith({
      limit: 25,
      page: 1,
      search: 'saved',
      until: new Date().toISOString().slice(0, 10),
    })
  })

  it('restores legacy future filters with any truthy value', async () => {
    route.query = { load: 'true', future: 'true' }
    const wrapper = mountPage()
    await flushPromises()
    expect(getCompetitions).toHaveBeenLastCalledWith({
      limit: 25,
      page: 1,
    })
    expect(wrapper.get('.keyword-selection .q-checkbox').attributes('aria-checked')).toBe('true')
  })

  it('displays competition information with only a competition detail link', async () => {
    route.query = { load: '1' }
    const wrapper = mountPage()
    await flushPromises()
    const table = wrapper.get('table')
    expect(table.text()).toContain('date')
    expect(table.text()).toContain('competition.type')
    expect(table.text()).toContain('competition.level')
    expect(table.text()).toContain('organizer')
    const row = table.get('tbody tr')
    expect(row.text()).toContain('2024-01-01 - 2024-01-02')
    expect(row.text()).toContain('Test competition')
    expect(row.text()).toContain('10m competition')
    expect(row.text()).toContain('Test Event')
    expect(row.text()).toContain('Open')
    expect(row.text()).toContain('Test Organization')
    const links = row.findAllComponents({ name: 'RouterLink' })
    expect(links).toHaveLength(1)
    expect(links[0]?.props('to')).toEqual({ name: 'competition-details', params: { id: 1 } })
  })

  it('renders every returned row even when a page has more than five competitions', async () => {
    route.query = { load: '1' }
    getCompetitions.mockResolvedValue({
      count: 8,
      results: Array.from({ length: 8 }, (_, index) => ({ ...fakeCompetition, id: index + 1 })),
    })
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.findAll('tbody tr')).toHaveLength(8)
  })

  it('makes each result row open its competition link', async () => {
    route.query = { load: '1' }
    getCompetitions.mockResolvedValue({
      count: 2,
      results: [fakeCompetition, { ...fakeCompetition, id: 2 }],
    })
    const wrapper = mountPage()
    await flushPromises()
    const rows = wrapper.findAll('tbody tr')
    expect(rows.map((row) => row.classes('clickable-row'))).toEqual([true, true])
    expect(rows.map((row) => row.findAll('a.row-link').length)).toEqual([1, 1])
    await rows[1]!.find('td').trigger('click')
    expect(push).not.toHaveBeenCalled()
  })

  it('restores date and future filters and pages through results', async () => {
    route.query = { load: '1', start: '2024-01-01', end: '2024-12-31', future: '1' }
    getCompetitions.mockResolvedValue({ count: 26, results: [fakeCompetition] })
    const wrapper = mountPage()
    await flushPromises()
    expect(getCompetitions).toHaveBeenCalledWith({
      limit: 25,
      page: 1,
      start: '2024-01-01',
      end: '2024-12-31',
    })
    await wrapper.findAll('button').at(-1)!.trigger('click')
    await flushPromises()
    expect(getCompetitions).toHaveBeenLastCalledWith({
      limit: 25,
      page: 2,
      start: '2024-01-01',
      end: '2024-12-31',
    })
  })

  it('reads legacy date prefixes and drops malformed dates instead of sending them', async () => {
    route.query = { load: '1', start: '2024-01-01T00:00', end: '2024-02-30', future: '1' }
    const wrapper = mountPage()
    await flushPromises()
    expect(getCompetitions).toHaveBeenCalledWith({ limit: 25, page: 1, start: '2024-01-01' })
    const dates = wrapper.findAll('input[type="date"]')
    expect(dates.map((input) => (input.element as HTMLInputElement).value)).toEqual([
      '2024-01-01',
      '',
    ])

    route.query = { load: '1', start: 'abc', end: ['2024-12-31', 'x'] }
    await flushPromises()
    expect(getCompetitions).toHaveBeenLastCalledWith(expect.objectContaining({ end: '2024-12-31' }))
    expect(getCompetitions.mock.lastCall![0]).not.toHaveProperty('start')
  })

  it('restores multiple saved levels and retains submitted levels when paging', async () => {
    route.query = { load: '1', level: '1,2', future: '1' }
    getCompetitions.mockResolvedValue({ count: 26, results: [fakeCompetition] })
    const wrapper = mountPage()
    await flushPromises()
    const select = wrapper.get<HTMLSelectElement>('#competition-levels')
    expect(Array.from(select.element.selectedOptions, (option) => option.value)).toEqual(['1', '2'])
    expect(getCompetitions).toHaveBeenCalledWith({ limit: 25, page: 1, level: [1, 2] })
    await select.setValue(['2'])
    await wrapper.findAll('button').at(-1)!.trigger('click')
    await flushPromises()
    expect(getCompetitions).toHaveBeenLastCalledWith({ limit: 25, page: 2, level: [1, 2] })
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(push).toHaveBeenCalledWith({
      name: 'competition-search',
      query: { level: '2', future: '1', load: '1' },
    })
    expect(getCompetitions).toHaveBeenLastCalledWith({ limit: 25, page: 1, level: [2] })
  })

  it('blocks malformed saved levels rather than broadening the search', async () => {
    route.query = { load: '1', level: '1,invalid' }
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('competition.unsupported_query')
    expect(getCompetitions).not.toHaveBeenCalled()
  })

  it('restores repeated saved level parameters including an unknown level', async () => {
    route.query = { load: '1', level: ['1', '7'], future: '1' }
    const wrapper = mountPage()
    await flushPromises()
    expect(getCompetitions).toHaveBeenCalledWith({ limit: 25, page: 1, level: [1, 7] })
    const select = wrapper.get<HTMLSelectElement>('#competition-levels')
    expect(Array.from(select.element.selectedOptions, (option) => option.value)).toEqual(['1', '7'])
    expect(select.text()).toContain('competition.level (7)')
  })

  it('surfaces level loading failures and retries', async () => {
    getCompetitionLevels.mockRejectedValueOnce(new Error('403'))
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('competition.levels_error')
    expect(wrapper.get<HTMLButtonElement>('button[type="submit"]').element.disabled).toBe(true)
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.get('#competition-levels').findAll('option')).toHaveLength(2)
    expect(wrapper.get<HTMLButtonElement>('button[type="submit"]').element.disabled).toBe(false)
  })

  it('reports an empty level list while allowing an unfiltered search', async () => {
    getCompetitionLevels.mockResolvedValue([])
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.text()).toContain('competition.levels_empty')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(getCompetitions).toHaveBeenCalledOnce()
  })

  it('surfaces errors and retries without losing the search', async () => {
    route.query = { load: '1', search: 'test' }
    getCompetitions.mockRejectedValueOnce(new Error('403'))
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('error_loading')
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Test competition')
  })

  it('surfaces a navigation failure instead of silently discarding the search', async () => {
    push.mockRejectedValueOnce(new Error('navigation failed'))
    const wrapper = mountPage()
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('error_loading')
    expect(getCompetitions).not.toHaveBeenCalled()
  })

  it('does not silently ignore invalid saved sport filters', async () => {
    route.query = { load: '1', sport: '1,2' }
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('competition.unsupported_query')
    expect(getCompetitions).not.toHaveBeenCalled()
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(getCompetitions).toHaveBeenCalledOnce()
  })

  it('restores sport and types, retains submitted filters when paging, and changes sport', async () => {
    route.query = { load: '1', sport: '1', type: '3,4', level: '2', future: '1' }
    getCompetitions.mockResolvedValue({ count: 26, results: [fakeCompetition] })
    const wrapper = mountPage()
    await flushPromises()
    expect(getCompetitionTypes).toHaveBeenCalledWith(1)
    expect(getCompetitions).toHaveBeenCalledWith({
      limit: 25,
      page: 1,
      sport: [1],
      type: [3, 4],
      level: [2],
    })
    const sportButtons = wrapper.get('.sport-selection').findAll('button')
    expect(sportButtons[1]!.attributes('aria-pressed')).toBe('true')
    expect(sportButtons[0]!.attributes('aria-pressed')).toBe('false')
    await sportButtons[1]!.trigger('click')
    expect(getCompetitionTypes).toHaveBeenCalledOnce()
    const select = wrapper.get<HTMLSelectElement>('#competition-types')
    expect(Array.from(select.element.selectedOptions, (option) => option.value)).toEqual(['3', '4'])
    await select.setValue(['4'])
    await wrapper.findAll('button').at(-1)!.trigger('click')
    await flushPromises()
    expect(getCompetitions).toHaveBeenLastCalledWith({
      limit: 25,
      page: 2,
      sport: [1],
      type: [3, 4],
      level: [2],
    })
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(push).toHaveBeenLastCalledWith({
      name: 'competition-search',
      query: { future: '1', level: '2', sport: '1', type: '4', load: '1' },
    })
    await sportButtons[2]!.trigger('click')
    await flushPromises()
    expect(sportButtons[2]!.attributes('aria-pressed')).toBe('true')
    expect(getCompetitionTypes).toHaveBeenLastCalledWith(2)
    expect(
      Array.from(wrapper.get<HTMLSelectElement>('#competition-types').element.selectedOptions),
    ).toHaveLength(0)
  })

  it('restores type-only searches and preserves unknown values', async () => {
    route.query = { load: '1', type: '9', future: '1' }
    const wrapper = mountPage()
    await flushPromises()
    expect(getCompetitionTypes).toHaveBeenCalledWith(undefined)
    expect(getCompetitions).toHaveBeenCalledWith({ limit: 25, page: 1, type: [9] })
    expect(wrapper.get('#competition-types').text()).toContain('competition.type (9)')
  })

  it('reports reference data errors and retries without losing selections', async () => {
    route.query = { load: '1', sport: '1', type: '3' }
    getSports.mockRejectedValueOnce(new Error('403'))
    getCompetitionTypes.mockRejectedValueOnce(new Error('403'))
    const wrapper = mountPage()
    await flushPromises()
    const alerts = wrapper.findAll('[role="alert"]')
    expect(alerts[0]!.text()).toContain('competition.sports_error')
    expect(alerts[1]!.text()).toContain('competition.types_error')
    expect(wrapper.get<HTMLButtonElement>('button[type="submit"]').element.disabled).toBe(true)
    await alerts[0]!.get('button').trigger('click')
    await alerts[1]!.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.get('.sport-selection').findAll('button')[1]!.attributes('aria-pressed')).toBe(
      'true',
    )
    expect(wrapper.get<HTMLSelectElement>('#competition-types').element.value).toBe('3')
  })

  it('discards stale type responses after sport changes', async () => {
    let resolve!: (types: { id: number; name: string }[]) => void
    getCompetitionTypes.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    getCompetitionTypes.mockResolvedValueOnce([{ id: 5, name: 'New type' }])
    const wrapper = mountPage()
    await flushPromises()
    const sportButtons = wrapper.get('.sport-selection').findAll('button')
    await sportButtons[1]!.trigger('click')
    await sportButtons[2]!.trigger('click')
    await flushPromises()
    resolve([{ id: 3, name: 'Old type' }])
    await flushPromises()
    expect(wrapper.get('#competition-types').text()).toContain('New type')
    expect(wrapper.get('#competition-types').text()).not.toContain('Old type')
  })

  it('sets the current year and resets legacy form fields', async () => {
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.get('.sport-selection').findAll('button')[1]!.trigger('click')
    await flushPromises()
    await wrapper.get('#competition-levels').setValue(['1'])
    await wrapper.get('#competition-types').setValue(['3'])
    await wrapper.get('.keyword-selection input').setValue('test')
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'competition.current_year')!
      .trigger('click')
    const year = new Date().getFullYear()
    const dates = wrapper.findAll<HTMLInputElement>('input[type="date"]')
    expect(dates.map((date) => date.element.value)).toEqual([`${year}-01-01`, `${year}-12-31`])
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'competition.reset')!
      .trigger('click')
    expect(dates.map((date) => date.element.value)).toEqual(['', ''])
    expect(wrapper.get<HTMLInputElement>('.keyword-selection input').element.value).toBe('')
    expect(wrapper.get('.sport-selection').findAll('button')[1]!.attributes('aria-pressed')).toBe(
      'true',
    )
    expect(
      wrapper.get<HTMLSelectElement>('#competition-types').element.selectedOptions,
    ).toHaveLength(0)
  })

  it('labels date and other filter groups', async () => {
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.get('.date-selection legend').attributes('id')).toBe('competition-date-heading')
    expect(wrapper.get('.date-selection legend').text()).toBe('date')
    expect(wrapper.get('.keyword-selection legend').attributes('id')).toBe(
      'competition-other-heading',
    )
    expect(wrapper.get('.keyword-selection legend').text()).toBe('competition.other_filters')
  })

  it('discards stale responses and displays the empty state', async () => {
    let resolve!: (value: { count: number; results: (typeof fakeCompetition)[] }) => void
    route.query = { load: '1', search: 'old' }
    getCompetitions.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    getCompetitions.mockResolvedValueOnce({ count: 0, results: [] })
    const wrapper = mountPage()
    route.query = { load: '1', search: 'new' }
    await flushPromises()
    resolve({ count: 1, results: [fakeCompetition] })
    await flushPromises()
    expect(wrapper.text()).toContain('competition.empty')
    expect(wrapper.text()).not.toContain('Test competition')
  })

  it('selects the only sport, hides the sport choice and searches with it', async () => {
    getSports.mockResolvedValue([{ id: 1, name: 'Shooting' }])
    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.find('.sport-selection').exists()).toBe(false)
    expect(getCompetitionTypes).toHaveBeenLastCalledWith(1)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(push).toHaveBeenLastCalledWith({
      name: 'competition-search',
      query: { sport: '1', load: '1' },
    })
  })

  it('shows the sport choice when the route selects a sport that is not available', async () => {
    route.query = { sport: '9' }
    getSports.mockResolvedValue([{ id: 1, name: 'Shooting' }])
    const wrapper = mountPage()
    await flushPromises()

    expect(wrapper.get('.sport-selection').text()).toContain('Shooting')
    expect(wrapper.get('.sport-selection [aria-pressed="true"]').text()).toContain('(9)')
  })
})
