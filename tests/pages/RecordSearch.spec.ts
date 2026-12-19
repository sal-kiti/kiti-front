import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'

const m = vi.hoisted(() => ({
  getSports: vi.fn(),
  getCategories: vi.fn(),
  getStatisticsCompetitionTypes: vi.fn(),
  getRecordLevels: vi.fn(),
}))
const { app } = vi.hoisted(() => ({
  app: { userStatus: 'ready', user: { is_staff: false, is_superuser: false } },
}))
vi.mock('@/stores/app', () => ({ useAppStore: () => app }))
vi.mock('@/services/kiti/competitions', () => ({ getSports: m.getSports }))
vi.mock('@/services/kiti/statistics', () => ({
  getCategories: m.getCategories,
  getStatisticsCompetitionTypes: m.getStatisticsCompetitionTypes,
}))
vi.mock('@/services/kiti/records', () => ({ getRecordLevels: m.getRecordLevels }))
vi.mock('@/components/RecordResults.vue', () => ({
  default: { props: ['query'], template: '<div class="results">{{ JSON.stringify(query) }}</div>' },
}))
import RecordSearch from '@/pages/RecordSearch.vue'

async function mountPage(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/records', component: RecordSearch }],
  })
  await router.push(path)
  const wrapper = mountWithDefaults(RecordSearch, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

enableAutoUnmount(afterEach)
describe('RecordSearch', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    app.user.is_staff = false
    app.user.is_superuser = false
    mockLocale.value = 'en'
    m.getSports.mockResolvedValue([
      { id: 1, name: 'Rifle' },
      { id: 2, name: 'Pistol' },
    ])
    m.getRecordLevels.mockResolvedValue([
      { id: 8, name: 'Area', abbreviation: 'AL' },
      { id: 9, name: 'National', abbreviation: 'SE' },
    ])
    m.getCategories.mockResolvedValue([{ id: 4, name: 'Women' }])
    m.getStatisticsCompetitionTypes.mockResolvedValue([{ id: 5, name: '10m' }])
  })

  it('asks for a sport before showing the form', async () => {
    const { wrapper, router } = await mountPage('/records')
    expect(wrapper.text()).toContain('record_page.select_sport')
    expect(wrapper.find('form').exists()).toBe(false)
    await wrapper.findAll('button')[0]!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ sport: '1' })
    expect((wrapper.find('select#record-level').element as HTMLSelectElement).value).toBe('9')
    expect(wrapper.find('.results').exists()).toBe(false)
  })

  it('submits the form to the route and searches from the query', async () => {
    const { wrapper, router } = await mountPage('/records?sport=1')
    await wrapper.find('select#record-category').setValue(['4'])
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.query).toMatchObject({
      sport: '1',
      level: '9',
      category: '4',
      load: '1',
    })
    expect(wrapper.find('.results').text()).toContain('"category":[4]')
    expect(wrapper.find('.results').text()).toContain('"level":9')
  })

  it('searches shared links with the default level once levels have loaded', async () => {
    const { wrapper } = await mountPage('/records?sport=1&historical=1&load=1')
    expect(wrapper.find('.results').text()).toBe('{"sport":1,"level":9,"historical":true}')
  })

  it('resets to the selected sport', async () => {
    const { wrapper, router } = await mountPage('/records?sport=1&category=4&load=1')
    const reset = wrapper.findAll('button').find((b) => b.text() === 'competition.reset')!
    await reset.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ sport: '1' })
    expect(wrapper.find('.results').exists()).toBe(false)
  })

  it('searches without a level when levels cannot be loaded', async () => {
    m.getRecordLevels.mockRejectedValue(new Error('x'))
    const { wrapper } = await mountPage('/records?sport=1&load=1')
    expect(wrapper.text()).toContain('stats.reference_error')
    expect(wrapper.find('.results').text()).toBe('{"sport":1,"historical":false}')
  })

  it('shows sport errors and reloads on locale change', async () => {
    m.getSports.mockRejectedValue(new Error('x'))
    const { wrapper } = await mountPage('/records?sport=1')
    expect(wrapper.text()).toContain('competition.sports_error')
    mockLocale.value = 'fi'
    await flushPromises()
    expect(m.getSports).toHaveBeenCalledTimes(2)
    expect(m.getCategories).toHaveBeenCalledTimes(2)
  })

  it('lets staff list all preliminary records without sport or level filters', async () => {
    app.user.is_staff = true
    const { wrapper, router } = await mountPage('/records?sport=1&load=1')
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'record_page.show_unapproved')!
      .trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ approved: '0' })
    expect(wrapper.find('.results').text()).toBe('{"approved":false}')
  })

  it('opens the legacy unapproved-record URL without sport filters', async () => {
    const { wrapper } = await mountPage('/records?approved=0')
    expect(wrapper.find('.results').text()).toBe('{"approved":false}')
  })

  it('selects the only sport and hides the sport choice', async () => {
    m.getSports.mockResolvedValue([{ id: 1, name: 'Rifle' }])
    const { wrapper, router } = await mountPage('/records')

    expect(router.currentRoute.value.query).toEqual({ sport: '1' })
    expect(wrapper.find('.sport-selection').exists()).toBe(false)
    expect(wrapper.find('form').exists()).toBe(true)
  })

  it('keeps the unapproved record list across sports when there is only one sport', async () => {
    m.getSports.mockResolvedValue([{ id: 1, name: 'Rifle' }])
    const { wrapper, router } = await mountPage('/records?approved=0')

    expect(router.currentRoute.value.query).toEqual({ approved: '0' })
    expect(wrapper.find('.results').text()).toBe('{"approved":false}')
    expect(wrapper.get('.sport-selection').text()).toContain('Rifle')
  })
})
