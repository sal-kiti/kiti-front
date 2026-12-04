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

import LoginRedirect from '../../src/pages/LoginRedirect.vue'

function setLoginPath(path: string | undefined) {
  vi.stubEnv('VITE_APP_LOGIN_PATH', path)
}

describe('LoginRedirect.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetMockRoute(mockRoute)
    setLoginPath('/auth/login/')
    mockWindowLocationReplace(locationReplace, { origin: 'http://localhost' })
  })

  afterEach(() => {
    restoreWindowLocation()
    vi.unstubAllEnvs()
  })

  it('includes the public path in the default next path', async () => {
    vi.stubEnv('VITE_APP_PUBLIC_PATH', '/new')

    mount(LoginRedirect)
    await flushPromises()

    expect(locationReplace.mock.calls[0]![0]).toContain('next=%2Fnew%2F')
  })

  it('redirects to login with the default next path', async () => {
    mount(LoginRedirect)
    await flushPromises()

    expect(locationReplace).toHaveBeenCalledWith('http://localhost/auth/login/?next=%2F')
  })

  it('forwards the next query parameter to login', async () => {
    mockRoute.query = { next: '/events/42' }

    mount(LoginRedirect)
    await flushPromises()

    expect(locationReplace).toHaveBeenCalledWith(
      'http://localhost/auth/login/?next=%2Fevents%2F42',
    )
  })

  it('normalizes absolute bases without a trailing slash', async () => {
    setLoginPath('https://accounts.example.test/applogin')
    mockRoute.query = { next: '/events' }

    mount(LoginRedirect)
    await flushPromises()

    expect(locationReplace).toHaveBeenCalledWith(
      'https://accounts.example.test/applogin?next=%2Fevents',
    )
  })
})
