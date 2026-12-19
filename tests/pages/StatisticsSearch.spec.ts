import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'
import type { FeatureContribution } from '@/features/registry'
import { pohjolanMaljaFeature } from '@/features/pohjolanMalja'
import { sjalRankingFeature } from '@/features/sjalRanking'
import { statisticsDivisionsFeature } from '@/features/statisticsDivisions'
import { statisticsGenderFeature } from '@/features/statisticsGender'

const m = vi.hoisted(() => ({
  getSports: vi.fn(),
  getCompetitionLevels: vi.fn(),
  getCategories: vi.fn(),
  getDivisions: vi.fn(),
  getOrganizations: vi.fn(),
  getStatisticsCompetitionTypes: vi.fn(),
}))
vi.mock('@/services/kiti/competitions', () => ({
  getSports: m.getSports,
  getCompetitionLevels: m.getCompetitionLevels,
}))
vi.mock('@/services/kiti/statistics', () => ({
  getCategories: m.getCategories,
  getDivisions: m.getDivisions,
  getOrganizations: m.getOrganizations,
  getStatisticsCompetitionTypes: m.getStatisticsCompetitionTypes,
}))
vi.mock('@/components/StatisticsResults.vue', () => ({
  default: { props: ['query'], template: '<div class="results">{{ JSON.stringify(query) }}</div>' },
}))
vi.mock('@/components/StatisticsLinkSave.vue', () => ({
  default: { template: '<div class="save-link" />' },
}))
const { app, activeProfile } = vi.hoisted(() => ({
  app: { userStatus: 'ready', user: { is_authenticated: true, is_staff: false }, editMode: false },
  activeProfile: { features: [] as FeatureContribution[] },
}))
vi.mock('@/stores/app', () => ({ useAppStore: () => app }))
vi.mock('@/organization/active', () => ({ getActiveOrganizationProfile: () => activeProfile }))
import StatisticsSearch from '@/pages/StatisticsSearch.vue'

async function mountPage(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/statistics', component: StatisticsSearch },
      { path: '/statistics/links/:id?', name: 'statistics-links', component: {} },
      { path: '/statistics/malja', name: 'statistics-malja', component: {} },
      { path: '/statistics/ranking', name: 'statistics-ranking', component: {} },
    ],
  })
  await router.push(path)
  const wrapper = mountWithDefaults(StatisticsSearch, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

enableAutoUnmount(afterEach)
describe('StatisticsSearch', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    app.userStatus = 'ready'
    app.user.is_staff = false
    app.editMode = false
    activeProfile.features = [pohjolanMaljaFeature]
    mockLocale.value = 'en'
    m.getSports.mockResolvedValue([
      { id: 1, name: 'Rifle' },
      { id: 2, name: 'Pistol' },
    ])
    m.getCompetitionLevels.mockResolvedValue([{ id: 3, name: 'Open' }])
    m.getCategories.mockResolvedValue([{ id: 4, name: 'Women' }])
    m.getStatisticsCompetitionTypes.mockResolvedValue([{ id: 5, name: '10m' }])
    m.getOrganizations.mockResolvedValue([{ id: 6, name: 'Club' }])
  })

  it('only offers saving searched statistics to staff in edit mode', async () => {
    app.user.is_staff = true
    app.editMode = true
    const { wrapper } = await mountPage('/statistics?sport=1&load=1')
    expect(wrapper.find('.save-link').exists()).toBe(true)
  })

  it('shows the saved statistics and feature sections as button links', async () => {
    app.user.is_staff = true
    const { wrapper } = await mountPage('/statistics')
    const links = wrapper.findAll('.section-links a')

    expect(links.map((link) => [link.attributes('href'), link.text()])).toEqual([
      ['/statistics/links', 'stats.saved_links'],
      ['/statistics/malja', 'stats.pohjolan_malja'],
    ])
    expect(links.every((link) => link.classes('q-btn'))).toBe(true)
  })

  it('links to Pohjolan malja only for staff', async () => {
    const guest = await mountPage('/statistics')
    expect(guest.wrapper.find('a[href="/statistics/malja"]').exists()).toBe(false)
    app.user.is_staff = true
    const staff = await mountPage('/statistics')
    expect(staff.wrapper.find('a[href="/statistics/malja"]').exists()).toBe(true)
  })

  it('shows public SJAL ranking while user status is still loading', async () => {
    activeProfile.features = [sjalRankingFeature]
    app.userStatus = 'loading'
    const { wrapper } = await mountPage('/statistics')
    expect(wrapper.find('a[href="/statistics/ranking"]').exists()).toBe(true)
  })

  it.each(['loading', 'error'])(
    'does not show the Pohjolan malja link while user status is %s',
    async (status) => {
      app.userStatus = status
      app.user.is_staff = true
      const { wrapper } = await mountPage('/statistics')
      expect(wrapper.find('a[href="/statistics/malja"]').exists()).toBe(false)
    },
  )

  it('does not show feature links disabled by the organization profile', async () => {
    activeProfile.features = []
    app.user.is_staff = true
    const { wrapper } = await mountPage('/statistics')

    expect(wrapper.find('a[href="/statistics/malja"]').exists()).toBe(false)
  })

  it('asks for a sport before showing the form', async () => {
    const { wrapper, router } = await mountPage('/statistics')
    expect(wrapper.text()).toContain('stats.select_sport')
    expect(wrapper.find('form').exists()).toBe(false)
    await wrapper.findAll('button')[0]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ sport: '1' })
    expect(wrapper.find('form').exists()).toBe(true)
    expect(m.getCategories).toHaveBeenCalled()
    expect(wrapper.find('.results').exists()).toBe(false)
  })

  it('submits the form to the route and shows results from the query', async () => {
    const { wrapper, router } = await mountPage('/statistics?sport=1')
    await wrapper.find('select#stats-category').setValue(['4'])
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.query).toMatchObject({
      sport: '1',
      category: '4',
      load: '1',
    })
    expect(wrapper.find('.results').text()).toContain('"category":[4]')
  })

  it('resets to the selected sport', async () => {
    const { wrapper, router } = await mountPage('/statistics?sport=1&category=4&load=1')
    expect(wrapper.find('.results').exists()).toBe(true)
    const reset = wrapper.findAll('button').find((b) => b.text() === 'competition.reset')!
    await reset.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ sport: '1' })
    expect(wrapper.find('.results').exists()).toBe(false)
  })

  it('opens the extra filters and loads organizations when the query uses them', async () => {
    await mountPage('/statistics?sport=1&organization=6&load=1')
    expect(m.getOrganizations).toHaveBeenCalled()
  })

  it('sets the current year dates', async () => {
    const { wrapper } = await mountPage('/statistics?sport=1')
    const year = new Date().getFullYear()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'competition.current_year')!
      .trigger('click')
    const dates = wrapper
      .findAll('input[type="date"]')
      .map((i) => (i.element as HTMLInputElement).value)
    expect(dates).toEqual([`${year}-01-01`, `${year}-12-31`])
  })

  it('shows reference and sport errors and reloads on locale change', async () => {
    m.getCategories.mockRejectedValue(new Error('x'))
    const { wrapper } = await mountPage('/statistics?sport=1')
    expect(wrapper.text()).toContain('stats.reference_error')
    m.getSports.mockRejectedValue(new Error('x'))
    mockLocale.value = 'fi'
    await flushPromises()
    expect(wrapper.text()).toContain('competition.sports_error')
    expect(m.getSports).toHaveBeenCalledTimes(2)
  })

  it('selects the only sport and hides the sport choice', async () => {
    m.getSports.mockResolvedValue([{ id: 1, name: 'Rifle' }])
    const { wrapper, router } = await mountPage('/statistics')

    expect(router.currentRoute.value.query).toEqual({ sport: '1' })
    expect(wrapper.find('.sport-selection').exists()).toBe(false)
    expect(wrapper.find('form').exists()).toBe(true)
    expect(m.getCategories).toHaveBeenCalledWith(1)

    await router.push('/statistics')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ sport: '1' })
  })

  describe('with the division filter', () => {
    beforeEach(() => {
      activeProfile.features = [statisticsDivisionsFeature]
      m.getDivisions.mockResolvedValue([
        { id: 1, name: 'Recurve' },
        { id: 2, name: 'Compound' },
      ])
      m.getCategories.mockResolvedValue([
        { id: 4, name: 'Recurve women', division: 1 },
        { id: 5, name: 'Compound men', division: 2 },
      ])
    })
    const options = (wrapper: Awaited<ReturnType<typeof mountPage>>['wrapper'], id: string) =>
      wrapper.findAll(`select#${id} option`).map((option) => option.text())

    it('narrows the categories to the selected divisions and searches with them', async () => {
      const { wrapper, router } = await mountPage('/statistics?sport=1&category=4,5')
      expect(m.getDivisions).toHaveBeenCalledWith(1)
      expect(wrapper.get('label[for="stats-division"]').text()).toBe(
        'statistics_divisions.division',
      )
      expect(options(wrapper, 'stats-division')).toEqual(['Recurve', 'Compound'])
      expect(options(wrapper, 'stats-category')).toEqual(['Recurve women', 'Compound men'])

      await wrapper.get('select#stats-division').setValue(['1'])
      expect(options(wrapper, 'stats-category')).toEqual(['Recurve women'])
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(router.currentRoute.value.query).toMatchObject({
        sport: '1',
        division: '1',
        category: '4',
        load: '1',
      })
      expect(wrapper.find('.results').text()).toContain('"division":[1]')
    })

    it('shows the division lists loading error with the other reference data', async () => {
      m.getDivisions.mockRejectedValueOnce(new Error('offline'))
      const { wrapper } = await mountPage('/statistics?sport=1')
      expect(wrapper.get('[role="alert"]').text()).toContain('stats.reference_error')

      await wrapper.get('[role="alert"] button').trigger('click')
      await flushPromises()
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
      expect(options(wrapper, 'stats-division')).toEqual(['Recurve', 'Compound'])
    })
  })

  it('filters by one gender among the extra fields when a feature adds it', async () => {
    activeProfile.features = [statisticsGenderFeature]
    const { wrapper, router } = await mountPage('/statistics?sport=1&gender=W&load=1')
    const genderSelect = () =>
      wrapper
        .findAllComponents({ name: 'QSelect' })
        .find((select) => select.props('label') === 'statistics_gender.gender')!

    expect(genderSelect().props('modelValue')).toBe('W')
    expect(genderSelect().props('options')).toEqual([
      { label: 'statistics_gender.all', value: '' },
      { label: 'statistics_gender.men', value: 'M' },
      { label: 'statistics_gender.women', value: 'W' },
    ])
    expect(wrapper.find('.results').text()).toContain('"gender":"W"')

    genderSelect().vm.$emit('update:modelValue', 'M')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.query).toMatchObject({ gender: 'M', load: '1' })
    expect(wrapper.find('.results').text()).toContain('"gender":"M"')
  })

  it('has no gender filter unless a feature adds it, and ignores one in the link', async () => {
    const { wrapper } = await mountPage('/statistics?sport=1&gender=W&group_results=2&load=1')

    const labels = wrapper.findAllComponents({ name: 'QSelect' }).map((s) => s.props('label'))
    expect(labels).toContain('stats.group_results')
    expect(labels).not.toContain('statistics_gender.gender')
    expect(wrapper.find('.results').text()).not.toContain('gender')
  })

  it('has no division filter unless a feature adds it, and ignores one in the link', async () => {
    const { wrapper } = await mountPage('/statistics?sport=1&division=1&load=1')

    expect(wrapper.find('select#stats-division').exists()).toBe(false)
    expect(m.getDivisions).not.toHaveBeenCalled()
    expect(wrapper.find('.results').text()).not.toContain('division')
  })
})
