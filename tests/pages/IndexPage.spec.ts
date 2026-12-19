import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { unauthenticatedUser } from '../fixtures/users'
import { mountWithDefaults } from '../support/mount'
import { useAppStore } from '@/stores/app'
import IndexPage from '@/pages/IndexPage.vue'
import type { OptionalSection } from '@/organization/profile'

const profile = vi.hoisted(() => ({ hiddenSections: [] as OptionalSection[] }))

vi.mock('@/services/kiti/users', () => ({ getCurrentUser: vi.fn() }))
vi.mock('@/organization/active', () => ({ getActiveOrganizationProfile: () => profile }))

function mountComponent() {
  const router = createRouter({
    history: createMemoryHistory('/new/'),
    routes: [
      { path: '/events', component: {} },
      { path: '/competitions', component: {} },
      { path: '/statistics', component: {} },
      { path: '/athletes', component: {} },
      { path: '/info', component: {} },
    ],
  })
  return mountWithDefaults(IndexPage, { global: { plugins: [router] } })
}

describe('IndexPage.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    profile.hiddenSections = []
  })

  it('renders the public sections without authenticated-only information', () => {
    const app = useAppStore()
    app.userStatus = 'ready'
    app.setUserInfo(unauthenticatedUser)
    const wrapper = mountComponent()

    expect(wrapper.find('h1').text()).toBe('home.heading')
    expect(wrapper.findAll('section')).toHaveLength(5)
    expect(wrapper.get('a[href="/new/events"]').text()).toContain('home.to_events')
    expect(wrapper.get('a[href="/new/competitions"]').text()).toContain('home.to_competitions')
    expect(wrapper.get('a[href="/new/athletes"]').text()).toContain('home.to_athletes')
    expect(wrapper.get('a[href="/new/statistics"]').text()).toContain('home.to_statistics')
    expect(wrapper.get('a[href="/new/records"]').text()).toContain('home.to_records')
    expect(wrapper.text()).not.toContain('home.not_available')
    expect(wrapper.find('a[href="/new/info"]').exists()).toBe(false)
  })

  it('shows the information section to authenticated users', () => {
    const app = useAppStore()
    app.userStatus = 'ready'
    app.setUserInfo({ ...unauthenticatedUser, is_authenticated: true })
    const wrapper = mountComponent()

    expect(wrapper.findAll('section')).toHaveLength(6)
    expect(wrapper.get('a[href="/new/info"]').text()).toContain('home.to_info')
  })

  it('leaves out the sections that the profile hides', () => {
    profile.hiddenSections = ['records']
    const app = useAppStore()
    app.userStatus = 'ready'
    app.setUserInfo(unauthenticatedUser)
    const wrapper = mountComponent()

    expect(wrapper.findAll('section')).toHaveLength(4)
    expect(wrapper.find('a[href="/new/records"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('home.to_records')
  })
})
