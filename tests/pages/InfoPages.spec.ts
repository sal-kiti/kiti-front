import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'

const m = vi.hoisted(() => ({
  getSports: vi.fn(),
  getCompetitionLayout: vi.fn(),
  getCategories: vi.fn(),
  getStatisticsCompetitionTypes: vi.fn(),
  getAllOrganizations: vi.fn(),
  getAreas: vi.fn(),
  getCompetitionType: vi.fn(),
  getAthletes: vi.fn(),
}))
vi.mock('@/services/kiti/competitions', () => ({
  getSports: m.getSports,
  getCompetitionLayout: m.getCompetitionLayout,
}))
vi.mock('@/services/kiti/statistics', () => ({
  getCategories: m.getCategories,
  getStatisticsCompetitionTypes: m.getStatisticsCompetitionTypes,
}))
vi.mock('@/services/kiti/info', () => ({
  getAllOrganizations: m.getAllOrganizations,
  getAreas: m.getAreas,
  getCompetitionType: m.getCompetitionType,
}))
vi.mock('@/services/kiti/athletes', () => ({ getAthletes: m.getAthletes }))
const { app } = vi.hoisted(() => ({
  app: {
    isAuthenticated: false,
    isStaff: false,
    userStatus: 'ready',
    get user() {
      return { is_authenticated: this.isAuthenticated, is_staff: this.isStaff }
    },
  },
}))
vi.mock('@/stores/app', () => ({ useAppStore: () => app }))
import InfoIndex from '@/pages/InfoIndex.vue'
import InfoSport from '@/pages/InfoSport.vue'
import InfoJudges from '@/pages/InfoJudges.vue'
import InfoOrganizations from '@/pages/InfoOrganizations.vue'
import InfoCompetitionType from '@/pages/InfoCompetitionType.vue'
import type { Athlete } from '@/services/kiti/athletes'

const routes: RouteRecordRaw[] = [
  { path: '/info', component: InfoIndex },
  { path: '/info/sports', name: 'info-sport', component: InfoSport },
  { path: '/info/judges', name: 'info-judges', component: InfoJudges },
  { path: '/athletes/:id', name: 'athlete-details', component: {} },
  { path: '/info/organizations', component: InfoOrganizations },
  { path: '/info/types/:id', name: 'info-competition-type', component: InfoCompetitionType },
  { path: '/pelias/import', name: 'result-import-pelias', component: {} },
]

async function mountPage(component: object, path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  const wrapper = mountWithDefaults(component, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.resetAllMocks()
  mockLocale.value = 'en'
  app.isAuthenticated = false
  app.isStaff = false
  m.getSports.mockResolvedValue([
    { id: 1, name: 'Rifle' },
    { id: 2, name: 'Pistol' },
  ])
  m.getCategories.mockResolvedValue([
    { id: 1, name: 'Women', abbreviation: 'W', team: false, gender: 'W' },
  ])
  m.getStatisticsCompetitionTypes.mockResolvedValue([
    { id: 5, name: '10m', abbreviation: 'R10', personal: true, team: false },
  ])
  m.getAthletes.mockResolvedValue({
    count: 0,
    page: 1,
    limit: 100,
    num_page: 1,
    results: [],
  })
})

describe('InfoIndex', () => {
  it('keeps the athlete check link hidden from guests', async () => {
    const { wrapper } = await mountPage(InfoIndex, '/info')
    const hrefs = wrapper.findAll('a').map((link) => link.attributes('href'))
    expect(hrefs).not.toContain('/info/athlete-check')
  })

  it('links to the athlete check for signed-in users', async () => {
    app.isAuthenticated = true
    const { wrapper } = await mountPage(InfoIndex, '/info')
    app.isAuthenticated = false
    const hrefs = wrapper.findAll('a').map((link) => link.attributes('href'))
    expect(hrefs).toContain('/info/athlete-check')
  })

  it('links to the athlete import for staff only', async () => {
    app.isAuthenticated = true
    app.isStaff = true
    const { wrapper } = await mountPage(InfoIndex, '/info')
    app.isAuthenticated = false
    app.isStaff = false
    const hrefs = wrapper.findAll('a').map((link) => link.attributes('href'))
    expect(hrefs).toContain('/info/athlete-import')
  })

  it('links to Pelias import for signed-in users', async () => {
    app.isAuthenticated = true
    app.isStaff = false
    const { wrapper } = await mountPage(InfoIndex, '/info')
    app.isAuthenticated = false
    const hrefs = wrapper.findAll('a').map((link) => link.attributes('href'))
    expect(hrefs).toContain('/pelias/import')
  })

  it('only links to sports and organizations for guests', async () => {
    const { wrapper } = await mountPage(InfoIndex, '/info')
    const hrefs = wrapper.findAll('a').map((link) => link.attributes('href'))
    expect(hrefs).toEqual(['/info/sports', '/info/organizations'])
  })

  it('links to the judges page for signed-in users', async () => {
    app.isAuthenticated = true
    const { wrapper } = await mountPage(InfoIndex, '/info')
    const hrefs = wrapper.findAll('a').map((link) => link.attributes('href'))
    expect(hrefs).toContain('/info/judges')
  })
})

describe('InfoSport', () => {
  it('asks for a sport, then lists categories and types', async () => {
    const { wrapper, router } = await mountPage(InfoSport, '/info/sports')
    expect(wrapper.text()).toContain('info_page.select_sport')
    await wrapper.findAll('button')[0]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ sport: '1' })
    expect(m.getCategories).toHaveBeenCalledWith(1)
    expect(wrapper.text()).toContain('Women')
    expect(wrapper.text()).toContain('info_page.gender_W')
    expect(wrapper.text()).toContain('R10')
  })

  it('opens a competition type through its link', async () => {
    const { wrapper, router } = await mountPage(InfoSport, '/info/sports?sport=1')
    await wrapper
      .findAll('a')
      .find((link) => link.text() === '10m')!
      .trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.params.id).toBe('5')
  })

  it('shows empty lists and retries after an error', async () => {
    m.getCategories.mockRejectedValueOnce(new Error('x')).mockResolvedValue([])
    m.getStatisticsCompetitionTypes.mockResolvedValue([])
    const { wrapper } = await mountPage(InfoSport, '/info/sports?sport=1')
    expect(wrapper.text()).toContain('error_loading')
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('info_page.no_categories')
    expect(wrapper.text()).toContain('info_page.no_types')
  })

  it('shows a sports error and clears data without a sport', async () => {
    m.getSports.mockRejectedValue(new Error('x'))
    const { wrapper, router } = await mountPage(InfoSport, '/info/sports?sport=1')
    expect(wrapper.text()).toContain('competition.sports_error')
    await router.push('/info/sports')
    await flushPromises()
    expect(wrapper.text()).toContain('info_page.select_sport')
  })

  it('reloads when the language changes', async () => {
    const { wrapper } = await mountPage(InfoSport, '/info/sports?sport=2')
    m.getSports.mockClear()
    mockLocale.value = 'fi'
    await flushPromises()
    expect(m.getSports).toHaveBeenCalled()
    expect(wrapper.exists()).toBe(true)
  })
})

describe('InfoJudges', () => {
  const athlete = {
    id: 10,
    first_name: 'Ada',
    last_name: 'Example',
    sport_id: '12345',
    organization_info: { id: 3, name: 'Club' },
    info: [
      { id: 1, type: 'merit', value: 'National judge' },
      { id: 2, type: 'merit', value: 'Range officer' },
      { id: 3, type: 'licence', value: 'Licence' },
    ],
  } as Athlete

  it('opens the athlete through the judge name link', async () => {
    m.getAthletes.mockResolvedValue({
      count: 1,
      page: 1,
      limit: 100,
      num_page: 1,
      results: [athlete],
    })
    const { wrapper, router } = await mountPage(InfoJudges, '/info/judges?sport=2')
    await flushPromises()
    await wrapper.get('a[href="/athletes/10"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/athletes/10')
  })

  it('lists sport judges with their qualifications and supports pagination', async () => {
    m.getAthletes.mockResolvedValue({
      count: 101,
      page: 1,
      limit: 100,
      num_page: 2,
      results: [athlete],
    })
    const { wrapper, router } = await mountPage(InfoJudges, '/info/judges?sport=2')
    await flushPromises()
    expect(m.getAthletes).toHaveBeenCalledWith({
      search: '',
      limit: 100,
      info: 'merit',
      sport: 2,
      page: 1,
    })
    expect(wrapper.get('table').text()).toContain('12345')
    expect(wrapper.get('table').text()).toContain('National judge, Range officer')
    expect(wrapper.get('table').text()).not.toContain('Licence')
    expect(wrapper.get('a[href="/athletes/10"]').text()).toBe('Ada Example')

    await wrapper.findComponent({ name: 'QPagination' }).vm.$emit('update:modelValue', 2)
    await flushPromises()
    expect(router.currentRoute.value.query.page).toBe('2')
    expect(m.getAthletes).toHaveBeenLastCalledWith({
      search: '',
      limit: 100,
      info: 'merit',
      sport: 2,
      page: 2,
    })
  })

  it('shows empty states and retries a failed judge request', async () => {
    m.getAthletes.mockRejectedValueOnce(new Error('offline'))
    const { wrapper } = await mountPage(InfoJudges, '/info/judges?sport=1')
    expect(wrapper.get('[role="alert"]').text()).toContain('info_page.judges_error')
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('info_page.no_judges')
  })

  it('asks the visitor to select a sport before loading judges', async () => {
    const { wrapper } = await mountPage(InfoJudges, '/info/judges')
    expect(wrapper.text()).toContain('info_page.select_judge_sport')
    expect(m.getAthletes).not.toHaveBeenCalled()
  })
})

describe('InfoOrganizations', () => {
  beforeEach(() => {
    m.getAllOrganizations.mockResolvedValue([
      { id: 1, name: 'Club', abbreviation: 'C', external: false, areas: [3] },
      { id: 2, name: 'Abroad', abbreviation: 'AB', external: true, areas: [] },
    ])
    m.getAreas.mockResolvedValue([{ id: 3, name: 'North', abbreviation: 'N' }])
  })

  it('splits clubs and external organizations and resolves areas', async () => {
    const { wrapper } = await mountPage(InfoOrganizations, '/info/organizations')
    const tables = wrapper.findAll('table')
    expect(tables).toHaveLength(2)
    expect(tables[0]!.text()).toContain('North')
    expect(tables[1]!.text()).toContain('Abroad')
  })

  it('sorts each organization table accessibly without changing initial API order', async () => {
    m.getAllOrganizations.mockResolvedValue([
      { id: 1, name: 'Zulu Club', abbreviation: 'Z', external: false, areas: [3] },
      { id: 3, name: 'Alpha Club', abbreviation: 'A', external: false, areas: [] },
      { id: 2, name: 'Beta Abroad', abbreviation: 'B', external: true, areas: [] },
      { id: 4, name: 'Alpha Abroad', abbreviation: 'A', external: true, areas: [] },
    ])
    const { wrapper } = await mountPage(InfoOrganizations, '/info/organizations')
    const tables = wrapper.findAll('table')
    const rows = (table: (typeof tables)[number]) =>
      table.findAll('tbody tr').map((row) => row.text())

    expect(rows(tables[0]!)).toEqual(['ZZulu ClubNorth', 'AAlpha Club'])
    expect(rows(tables[1]!)).toEqual(['BBeta Abroad', 'AAlpha Abroad'])

    const internalName = tables[0]!.findAll('button').find((button) => button.text() === 'name')!
    await internalName.trigger('click')
    expect(internalName.element.closest('th')?.getAttribute('aria-sort')).toBe('ascending')
    expect(rows(tables[0]!)).toEqual(['AAlpha Club', 'ZZulu ClubNorth'])

    const internalArea = tables[0]!
      .findAll('button')
      .find((button) => button.text() === 'info_page.area')!
    await internalArea.trigger('click')
    expect(rows(tables[0]!)).toEqual(['AAlpha Club', 'ZZulu ClubNorth'])
    await internalArea.trigger('click')
    expect(internalArea.element.closest('th')?.getAttribute('aria-sort')).toBe('descending')
    expect(rows(tables[0]!)).toEqual(['ZZulu ClubNorth', 'AAlpha Club'])

    const internalAbbreviation = tables[0]!
      .findAll('button')
      .find((button) => button.text() === 'info_page.abbreviation')!
    await internalAbbreviation.trigger('click')
    expect(rows(tables[0]!)).toEqual(['AAlpha Club', 'ZZulu ClubNorth'])

    const externalName = tables[1]!.findAll('button').find((button) => button.text() === 'name')!
    await externalName.trigger('click')
    expect(rows(tables[1]!)).toEqual(['AAlpha Abroad', 'BBeta Abroad'])
    await externalName.trigger('click')
    expect(externalName.element.closest('th')?.getAttribute('aria-sort')).toBe('descending')
    expect(rows(tables[1]!)).toEqual(['BBeta Abroad', 'AAlpha Abroad'])

    const externalAbbreviation = tables[1]!
      .findAll('button')
      .find((button) => button.text() === 'info_page.abbreviation')!
    await externalAbbreviation.trigger('click')
    expect(rows(tables[1]!)).toEqual(['AAlpha Abroad', 'BBeta Abroad'])
  })

  it('shows an error and retries', async () => {
    m.getAllOrganizations.mockRejectedValueOnce(new Error('x'))
    const { wrapper } = await mountPage(InfoOrganizations, '/info/organizations')
    expect(wrapper.text()).toContain('error_loading')
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('table')).toHaveLength(2)
  })

  it('shows empty states', async () => {
    m.getAllOrganizations.mockResolvedValue([])
    const { wrapper } = await mountPage(InfoOrganizations, '/info/organizations')
    expect(wrapper.text()).toContain('info_page.no_organizations')
  })
})

describe('InfoCompetitionType', () => {
  beforeEach(() => {
    m.getCompetitionType.mockResolvedValue({
      id: 5,
      name: '10m',
      abbreviation: 'R10',
      personal: true,
      team: false,
      sport: 1,
      layout: 7,
    })
    m.getCompetitionLayout.mockResolvedValue([])
  })

  it('renders the layout like the results table using the layout type', async () => {
    m.getCompetitionLayout.mockResolvedValue([
      { id: 1, block: 0, row: 1, col: 0, label: 'Finals', name: 'nolimit' },
      { id: 2, block: 1, row: 1, col: 2, label: '', name: 'result' },
      { id: 3, block: 1, row: 1, col: 1, label: 'Shots', name: 'pos' },
      { id: 4, block: 1, row: 2, col: 2, label: '', name: 'S1-1' },
      { id: 5, block: 0, row: 1, col: 0, label: 'preliminary', name: 'pre' },
      { id: 6, block: 2, row: 1, col: 1, label: 'X', name: 'S2-1' },
      { id: 7, block: 0, row: 1, col: 0, label: 'Other', name: 'o' },
    ])
    const { wrapper } = await mountPage(InfoCompetitionType, '/info/types/5')
    expect(m.getCompetitionType).toHaveBeenCalledWith(5)
    expect(m.getCompetitionLayout).toHaveBeenCalledWith(7)
    expect(wrapper.get('h1').text()).toBe('10m')
    expect(wrapper.findAll('h3').map((h) => h.text())).toEqual([
      'results.final',
      'results.preliminary',
    ])
    const headers = wrapper.findAll('table')[0]!.findAll('th')
    expect(headers.map((h) => h.text())).toEqual(['results.position', 'results.result'])
    const cells = wrapper.findAll('table')[0]!.findAll('td')
    expect(cells[0]!.text()).toContain('results.prone')
    expect(cells[1]!.text()).toBe('resultS1-1')
  })

  it('falls back to the default layout', async () => {
    const { wrapper } = await mountPage(InfoCompetitionType, '/info/types/5')
    expect(wrapper.findAll('th')).toHaveLength(5)
    expect(wrapper.text()).toContain('position')
  })

  it('shows errors', async () => {
    m.getCompetitionType.mockRejectedValueOnce(new Error('x'))
    const { wrapper } = await mountPage(InfoCompetitionType, '/info/types/5')
    expect(wrapper.text()).toContain('error_loading')
  })
})
