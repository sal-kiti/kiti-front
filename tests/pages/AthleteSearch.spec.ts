import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'
import { resetStoreMock, setMockEditMode, setMockUser } from '../support/stores'
import { staffUser, unauthenticatedUser } from '../fixtures/users'

const { getAthletes } = vi.hoisted(() => ({ getAthletes: vi.fn() }))
vi.mock('@/services/kiti/athletes', () => ({ getAthletes }))
import AthleteSearch from '@/pages/AthleteSearch.vue'

const athlete = {
  id: 7,
  first_name: 'Ada',
  last_name: 'Example',
  sport_id: '123',
  organization_info: { name: 'Club' },
}
const page = (count = 1) => ({ count, page: 1, limit: 10, num_page: 1, results: [athlete] })

async function mountPage(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/athletes', component: AthleteSearch },
      { path: '/athletes/:id', name: 'athlete-details', component: {} },
    ],
  })
  await router.push(path)
  const wrapper = mountWithDefaults(AthleteSearch, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

enableAutoUnmount(afterEach)
describe('AthleteSearch', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockLocale.value = 'en'
    resetStoreMock()
    getAthletes.mockResolvedValue(page())
  })

  it('does not search without criteria and disables the button', async () => {
    const { wrapper, router } = await mountPage('/athletes')
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined()
    await wrapper.find('form').trigger('submit')
    expect(router.currentRoute.value.query).toEqual({})
    expect(getAthletes).not.toHaveBeenCalled()
  })

  it('submits to the route and lists athletes linking to their pages', async () => {
    const { wrapper, router } = await mountPage('/athletes')
    await wrapper.find('input').setValue(' ada ')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ search: 'ada', limit: '10', load: '1' })
    expect(getAthletes).toHaveBeenCalledWith({ search: 'ada', limit: 10, page: 1 })
    expect(wrapper.find('a[href="/athletes/7"]').text()).toBe('Ada Example')
    await wrapper.find('a[href="/athletes/7"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/athletes/7')
  })

  it('stretches the athlete link over the result row', async () => {
    const { wrapper } = await mountPage('/athletes?search=ada&load=1')
    const links = wrapper.findAll('tr.clickable-row a.row-link')
    expect(links.map((link) => link.attributes('href'))).toEqual(['/athletes/7'])
  })

  it('restores the search, page and info filter from the query', async () => {
    const { wrapper } = await mountPage('/athletes?search=ada&limit=25&info=merit&page=2&load=1')
    expect(getAthletes).toHaveBeenCalledWith({ search: 'ada', limit: 25, info: 'merit', page: 2 })
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('ada')
  })

  it('ignores the info filter for anonymous users', async () => {
    setMockUser(unauthenticatedUser)
    const { wrapper } = await mountPage('/athletes?search=ada&info=merit&load=1')
    expect(getAthletes).toHaveBeenCalledWith({ search: 'ada', limit: 10, page: 1 })
    expect(wrapper.text()).not.toContain('athlete_page.info_filter')
  })

  it('offers the admin link in staff edit mode without navigating the result row', async () => {
    setMockUser(staffUser)
    setMockEditMode(true)
    const { wrapper, router } = await mountPage('/athletes?search=ada&load=1')
    const link = wrapper.find('a[href$="/admin/results/athlete/7/change/"]')
    expect(link.exists()).toBe(true)
    link.element.addEventListener('click', (event) => event.preventDefault())
    await link.trigger('click')
    expect(router.currentRoute.value.path).toBe('/athletes')
  })

  it('paginates through the route', async () => {
    getAthletes.mockResolvedValue(page(25))
    const { wrapper, router } = await mountPage('/athletes?search=ada&load=1')
    await wrapper
      .findAll('.q-btn')
      .find((b) => b.text() === 'stats.next')!
      .trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.page).toBe('2')
    expect(getAthletes).toHaveBeenLastCalledWith({ search: 'ada', limit: 10, page: 2 })
  })

  it('shows empty, error and retry states and resets', async () => {
    getAthletes.mockResolvedValueOnce({ ...page(0), results: [] })
    const { wrapper, router } = await mountPage('/athletes?search=zzz&load=1')
    expect(wrapper.text()).toContain('athlete_page.empty')
    getAthletes.mockRejectedValueOnce(new Error('x'))
    mockLocale.value = 'fi'
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('tbody tr').exists()).toBe(true)
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'competition.reset')!
      .trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({})
    expect(wrapper.find('table').exists()).toBe(false)
  })

  it('lists athletes without an organization', async () => {
    getAthletes.mockResolvedValue({
      ...page(2),
      results: [athlete, { ...athlete, id: 8, first_name: 'Bea', organization_info: null }],
    })
    const { wrapper } = await mountPage('/athletes?search=example&load=1')

    expect(wrapper.find('a[href="/athletes/8"]').text()).toBe('Bea Example')
    expect(wrapper.findAll('tbody tr')[1]!.findAll('td')[2]!.text()).toBe('')
  })
})
