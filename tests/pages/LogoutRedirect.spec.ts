import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  createLocationReplaceSpy,
  mockWindowLocationReplace,
  restoreWindowLocation,
} from '../support/location'
import { createMockRoute, resetMockRoute } from '../support/router'

const mockRoute = createMockRoute()
const locationReplace = createLocationReplaceSpy()

vi.mock('vue-router', () => ({
  useRoute: () => mockRoute,
}))

import LogoutRedirect from '../../src/pages/LogoutRedirect.vue'

function setLoginPath(path: string | undefined) {
  vi.stubEnv('VITE_APP_LOGIN_PATH', path)
}

describe('LogoutRedirect.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetMockRoute(mockRoute)
    setLoginPath('https://accounts.example.test/auth/logout')
    mockWindowLocationReplace(locationReplace)
  })

  afterEach(() => {
    restoreWindowLocation()
    vi.unstubAllEnvs()
  })

  it('redirects to logout with the default next path', async () => {
    mount(LogoutRedirect)
    await flushPromises()

    expect(locationReplace).toHaveBeenCalledWith(
      'https://accounts.example.test/auth/logout?next=%2F',
    )
  })

  it('forwards the next query parameter to logout', async () => {
    mockRoute.query = { next: '/events' }

    mount(LogoutRedirect)
    await flushPromises()

    expect(locationReplace).toHaveBeenCalledWith(
      'https://accounts.example.test/auth/logout?next=%2Fevents',
    )
  })
})
