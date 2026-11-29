import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { authenticatedUser, unauthenticatedUser } from '../fixtures/users'
import { mountWithDefaults } from '../support/mount'
import { useAppStore } from '@/stores/app'
import IndexPage from '@/pages/IndexPage.vue'

vi.mock('@/services/kiti/users', () => ({ getCurrentUser: vi.fn() }))

function mountComponent() {
  const router = createRouter({
    history: createMemoryHistory('/new/'),
    routes: [
      { path: '/events', component: {} },
      { path: '/competitions', component: {} },
      { path: '/statistics', component: {} },
      { path: '/athletes', component: {} },
    ],
  })
  return mountWithDefaults(IndexPage, { global: { plugins: [router] } })
}

describe('IndexPage.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('renders the public sections and links to available pages', () => {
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
    expect(
      wrapper
        .findAll('section')
        .filter((section) => section.text().includes('home.not_available'))
        .map((section) => section.find('h2').text()),
    ).toEqual(['Records'])
    expect(wrapper.text()).not.toContain('home.info_description')
  })

  it('shows the information section only after an authenticated response', async () => {
    const app = useAppStore()
    app.setUserInfo(authenticatedUser)
    const wrapper = mountComponent()

    expect(wrapper.text()).not.toContain('home.info_description')
    app.userStatus = 'ready'
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('home.info_description')
    app.userStatus = 'error'
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).not.toContain('home.info_description')
  })
})
