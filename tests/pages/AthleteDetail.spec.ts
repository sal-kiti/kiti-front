import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { AxiosError } from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'
import { useAppStore } from '@/stores/app'

const { getAthlete } = vi.hoisted(() => ({ getAthlete: vi.fn() }))
vi.mock('@/services/kiti/athletes', () => ({ getAthlete }))
vi.mock('@/services/kiti/users', () => ({ getCurrentUser: vi.fn() }))
vi.mock('@/components/AthleteResults.vue', () => ({
  default: { props: ['athleteId'], template: '<div class="results">{{ athleteId }}</div>' },
}))
vi.mock('@/components/AthleteEventContacts.vue', () => ({
  default: { props: ['athleteId'], template: '<div class="contacts">{{ athleteId }}</div>' },
}))
import AthleteDetail from '@/pages/AthleteDetail.vue'

const athlete = {
  id: 5,
  first_name: 'Ada',
  last_name: 'Example',
  sport_id: '123',
  organization_info: { name: 'Club' },
  info: [
    { id: 1, type: 'licence', value: 'L1' },
    { id: 2, type: 'merit', value: 'M1' },
  ],
}

async function mountPage(id: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/athletes/:id', component: AthleteDetail }],
  })
  await router.push(`/athletes/${id}`)
  const wrapper = mountWithDefaults(AthleteDetail, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}
const httpError = (status: number) =>
  new AxiosError('x', undefined, undefined, undefined, { status } as never)

enableAutoUnmount(afterEach)
describe('AthleteDetail', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    setActivePinia(createPinia())
    mockLocale.value = 'en'
  })

  it('shows athlete information, licences, merits and results', async () => {
    getAthlete.mockResolvedValue(athlete)
    const { wrapper } = await mountPage('5')
    expect(wrapper.find('h1').text()).toBe('Ada Example')
    expect(wrapper.text()).toContain('123')
    expect(wrapper.text()).toContain('Club')
    expect(wrapper.text()).toContain('L1')
    expect(wrapper.text()).toContain('M1')
    expect(wrapper.find('.results').text()).toBe('5')
    expect(getAthlete).toHaveBeenCalledWith(5)
  })

  describe('licences and merits', () => {
    const dated = {
      ...athlete,
      info: [
        {
          id: 1,
          type: 'licence',
          value: 'Current',
          date_start: '2026-01-01',
          date_end: '2026-12-31',
        },
        {
          id: 2,
          type: 'licence',
          value: 'Expired',
          date_start: '2025-01-01',
          date_end: '2025-12-31',
        },
        { id: 3, type: 'licence', value: 'Open', date_start: null, date_end: null },
        { id: 4, type: 'merit', value: 'Old merit', date_start: null, date_end: '2024-05-01' },
      ],
    }

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 5, 15))
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    const groupTexts = (wrapper: Awaited<ReturnType<typeof mountPage>>['wrapper'], title: string) =>
      wrapper
        .findAll('dt')
        .find((dt) => dt.text() === title)!
        .element.parentElement!.querySelectorAll('dd')

    it('shows current entries and reveals expired ones with a toggle', async () => {
      getAthlete.mockResolvedValue(dated)
      const { wrapper } = await mountPage('5')
      const licences = () =>
        [...groupTexts(wrapper, 'athlete_page.licences')].map((dd) => dd.textContent!.trim())
      expect(licences()).toEqual([
        'Current (athlete_page.valid_until)',
        'Open',
        'athlete_page.show_all_licences',
      ])
      const toggle = wrapper.find('button[aria-expanded="false"]')
      await toggle.trigger('click')
      expect(toggle.attributes('aria-expanded')).toBe('true')
      expect(licences()).toEqual([
        'Current (athlete_page.valid_until)',
        'Open',
        'athlete_page.show_current_licences',
        'Expired (athlete_page.valid_until)',
      ])
      await toggle.trigger('click')
      expect(licences()).not.toContain('Expired (athlete_page.valid_until)')
    })

    it('says when no merit is current', async () => {
      getAthlete.mockResolvedValue(dated)
      const { wrapper } = await mountPage('5')
      const merits = [...groupTexts(wrapper, 'athlete_page.merits')].map((dd) =>
        dd.textContent!.trim(),
      )
      expect(merits).toEqual(['athlete_page.no_current_merits', 'athlete_page.show_all_merits'])
    })

    it('shows the validity period to staff', async () => {
      getAthlete.mockResolvedValue(dated)
      const app = useAppStore()
      app.userStatus = 'ready'
      app.user.is_staff = true
      const { wrapper } = await mountPage('5')
      expect(wrapper.text()).toContain('Current (athlete_page.valid_between)')
    })

    it('has no toggle when every entry is current', async () => {
      getAthlete.mockResolvedValue(athlete)
      const { wrapper } = await mountPage('5')
      expect(wrapper.find('button[aria-expanded]').exists()).toBe(false)
    })
  })

  it('shows contacts only to authenticated users after user status is ready', async () => {
    getAthlete.mockResolvedValue(athlete)
    const app = useAppStore()
    app.user.is_authenticated = true
    const { wrapper } = await mountPage('5')
    expect(wrapper.find('.contacts').exists()).toBe(false)
    app.userStatus = 'ready'
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.contacts').text()).toBe('5')
    app.user.is_authenticated = false
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.contacts').exists()).toBe(false)
  })

  it('offers the athlete admin link only in staff edit mode', async () => {
    getAthlete.mockResolvedValue(athlete)
    const app = useAppStore()
    app.userStatus = 'ready'
    app.user.is_staff = true
    const { wrapper } = await mountPage('5')
    expect(wrapper.find('a[href$="/admin/results/athlete/5/change/"]').exists()).toBe(false)
    app.editMode = true
    await wrapper.vm.$nextTick()
    expect(wrapper.find('a[href$="/admin/results/athlete/5/change/"]').exists()).toBe(true)
  })

  it('hides optional fields when absent', async () => {
    getAthlete.mockResolvedValue({ ...athlete, sport_id: null, info: [] })
    const { wrapper } = await mountPage('5')
    expect(wrapper.text()).not.toContain('athlete_page.licences')
    expect(wrapper.text()).not.toContain('athlete_page.merits')
    expect(wrapper.text()).not.toContain('athlete_page.sport_id')
  })

  it('shows not found for invalid ids and 404 responses', async () => {
    const invalid = await mountPage('abc')
    expect(invalid.wrapper.text()).toContain('error_404')
    expect(getAthlete).not.toHaveBeenCalled()
    getAthlete.mockRejectedValue(httpError(404))
    const missing = await mountPage('9')
    expect(missing.wrapper.text()).toContain('error_404')
  })

  it('shows a retryable error', async () => {
    getAthlete.mockRejectedValueOnce(httpError(500)).mockResolvedValueOnce(athlete)
    const { wrapper } = await mountPage('5')
    expect(wrapper.find('[role="alert"]').text()).toContain('error_loading')
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('h1').text()).toBe('Ada Example')
  })

  it('reloads on locale change and when the id changes', async () => {
    getAthlete.mockResolvedValue(athlete)
    const { wrapper, router } = await mountPage('5')
    mockLocale.value = 'fi'
    await flushPromises()
    expect(getAthlete).toHaveBeenCalledTimes(2)
    await router.push('/athletes/6')
    await flushPromises()
    expect(getAthlete).toHaveBeenLastCalledWith(6)
    expect(wrapper.exists()).toBe(true)
  })

  it('leaves out the club of an athlete without an organization', async () => {
    getAthlete.mockResolvedValue({ ...athlete, organization_info: null })
    const { wrapper } = await mountPage('5')

    expect(wrapper.find('h1').text()).toContain('Ada')
    expect(wrapper.text()).not.toContain('stats.club')
  })
})
