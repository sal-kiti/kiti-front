import { describe, expect, it, vi } from 'vitest'
import { mountWithDefaults } from './support/mount'

const { profileResolution } = vi.hoisted(() => ({
  profileResolution: {
    status: 'invalid' as const,
    requestedId: 'unknown-profile',
    reason: 'unknown' as const,
  },
}))

vi.mock('@/organization/profile', () => ({
  organizationProfileResolution: profileResolution,
}))

import App from '@/App.vue'

describe('App.vue', () => {
  it('shows an accessible startup error and does not render the application on invalid profile config', () => {
    const wrapper = mountWithDefaults(App, {
      global: { stubs: { 'router-view': true } },
    })

    expect(wrapper.get('[role="alert"]').text()).toContain('organization_profile_error.title')
    expect(wrapper.text()).toContain('organization_profile_error.message')
    expect(wrapper.findComponent({ name: 'RouterView' }).exists()).toBe(false)
  })
})
