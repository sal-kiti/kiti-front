import { afterEach, describe, expect, it, vi } from 'vitest'
import { redirectToLegacyAdmin } from '@/router/legacy'
import { legacyAdminUrl } from '@/utils/url'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('legacyAdminUrl', () => {
  it('joins a local admin path without duplicate slashes', () => {
    vi.stubGlobal('location', { origin: 'https://frontend.example.test' })
    vi.stubEnv('VITE_APP_ADMIN_URL', '/admin/')

    expect(legacyAdminUrl('record', '5')).toBe(
      'https://frontend.example.test/admin/results/record/5/',
    )
  })

  it('preserves an absolute backend base and includes the history suffix', () => {
    vi.stubEnv('VITE_APP_ADMIN_URL', 'https://backend.example.test/kiti/admin/')

    expect(legacyAdminUrl('competition', '42', true)).toBe(
      'https://backend.example.test/kiti/admin/results/competition/42/history/',
    )
  })

  it('encodes route parameters as path segments', () => {
    vi.stubGlobal('location', { origin: 'https://frontend.example.test' })
    vi.stubEnv('VITE_APP_ADMIN_URL', '/admin')

    expect(legacyAdminUrl('result model', 'id/with/slash')).toBe(
      'https://frontend.example.test/admin/results/result%20model/id%2Fwith%2Fslash/',
    )
  })

  it('navigates to the configured admin URL', () => {
    vi.stubEnv('VITE_APP_ADMIN_URL', 'https://backend.example.test/admin')
    const navigate = vi.fn()

    redirectToLegacyAdmin('result', '81', true, navigate)

    expect(navigate).toHaveBeenCalledWith(
      'https://backend.example.test/admin/results/result/81/history/',
    )
  })
})
