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

function setLogoutPath(path: string | undefined) {
  vi.stubEnv('VITE_APP_LOGOUT_PATH', path)
}

describe('LogoutRedirect.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetMockRoute(mockRoute)
    vi.stubEnv('VITE_APP_LOGIN_PATH', 'https://accounts.example.test/auth/login/')
    setLogoutPath('https://accounts.example.test/auth/logout/')
    mockWindowLocationReplace(locationReplace)
  })

  afterEach(() => {
    restoreWindowLocation()
    vi.unstubAllEnvs()
  })

  it('includes the public path in the default next path', async () => {
    vi.stubEnv('VITE_APP_PUBLIC_PATH', '/new')

    mount(LogoutRedirect)
    await flushPromises()

    expect(locationReplace.mock.calls[0]![0]).toContain('next=%2Fnew%2F')
  })

  it('redirects to logout with the default next path', async () => {
    mount(LogoutRedirect)
    await flushPromises()

    expect(locationReplace).toHaveBeenCalledWith(
      'https://accounts.example.test/auth/logout/?next=%2F',
    )
  })

  it('forwards the next query parameter to logout', async () => {
    mockRoute.query = { next: '/events' }

    mount(LogoutRedirect)
    await flushPromises()

    expect(locationReplace).toHaveBeenCalledWith(
      'https://accounts.example.test/auth/logout/?next=%2Fevents',
    )
  })

  it('resolves a relative logout path against the current origin', async () => {
    setLogoutPath('/auth/logout/')
    mockWindowLocationReplace(locationReplace, { origin: 'http://localhost' })

    mount(LogoutRedirect)
    await flushPromises()

    expect(locationReplace).toHaveBeenCalledWith('http://localhost/auth/logout/?next=%2F')
  })
})
