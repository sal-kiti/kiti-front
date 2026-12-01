import { enableAutoUnmount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithDefaults } from '../support/mount'
import { useAppStore } from '@/stores/app'

vi.mock('@/services/kiti/users', () => ({ getCurrentUser: vi.fn() }))
import AthleteAdminLink from '@/components/AthleteAdminLink.vue'

enableAutoUnmount(afterEach)
describe('AthleteAdminLink', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubEnv('VITE_APP_ADMIN_URL', '/admin')
  })

  afterEach(() => vi.unstubAllEnvs())

  it('only shows the link to staff in edit mode when user status is ready', async () => {
    const app = useAppStore()
    app.editMode = true
    app.user.is_staff = true
    const wrapper = mountWithDefaults(AthleteAdminLink, {
      props: { athleteId: 7, name: 'Ada Example' },
    })
    expect(wrapper.find('a').exists()).toBe(false)
    app.userStatus = 'ready'
    await wrapper.vm.$nextTick()
    expect(wrapper.find('a').attributes('href')).toBe(
      `${location.origin}/admin/results/athlete/7/change/`,
    )
    expect(wrapper.find('a').attributes('aria-label')).toBe('athlete_page.admin_for')
    app.editMode = false
    await wrapper.vm.$nextTick()
    expect(wrapper.find('a').exists()).toBe(false)
    app.editMode = true
    app.user.is_staff = false
    await wrapper.vm.$nextTick()
    expect(wrapper.find('a').exists()).toBe(false)
    app.userStatus = 'error'
    app.user.is_staff = true
    await wrapper.vm.$nextTick()
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('uses the configured backend base independently of the frontend base', () => {
    vi.stubEnv('VITE_APP_ADMIN_URL', 'https://backend.example.test/kiti/admin/')
    const app = useAppStore()
    app.userStatus = 'ready'
    app.user.is_staff = true
    app.editMode = true
    const wrapper = mountWithDefaults(AthleteAdminLink, {
      props: { athleteId: 42, name: 'Test' },
    })
    expect(wrapper.find('a').attributes('href')).toBe(
      'https://backend.example.test/kiti/admin/results/athlete/42/change/',
    )
  })
})
