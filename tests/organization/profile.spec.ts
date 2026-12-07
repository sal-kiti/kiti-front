import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  resolveOrganizationProfile,
  salProfile,
  type OrganizationProfile,
} from '@/organization/profile'

const fixtureProfile: OrganizationProfile = {
  id: 'fixture',
  branding: {
    nameKey: 'federation_name',
    logo: '/fixture-logo.svg',
    logoAltTextKey: 'federation_name',
    destination: 'https://fixture.example.test/',
  },
}

describe('organization profile resolution', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
    vi.restoreAllMocks()
  })

  it('defaults to the registered SAL profile when no ID is configured', () => {
    expect(resolveOrganizationProfile(undefined)).toEqual({
      status: 'ready',
      profile: salProfile,
    })
  })

  it('selects a registered fixture profile', () => {
    expect(
      resolveOrganizationProfile('fixture', { sal: salProfile, fixture: fixtureProfile }),
    ).toEqual({ status: 'ready', profile: fixtureProfile })
  })

  it.each(['', 'SAL', ' two words ', 'not/a/profile'])(
    'rejects malformed profile IDs: %j',
    (profileId) => {
      expect(resolveOrganizationProfile(profileId)).toEqual({
        status: 'invalid',
        requestedId: profileId,
        reason: 'malformed',
      })
    },
  )

  it('reports an unknown profile instead of falling back to SAL', () => {
    expect(resolveOrganizationProfile('unknown')).toEqual({
      status: 'invalid',
      requestedId: 'unknown',
      reason: 'unknown',
    })
  })

  it('reports a missing default profile', () => {
    expect(resolveOrganizationProfile(undefined, {})).toEqual({
      status: 'invalid',
      requestedId: 'sal',
      reason: 'missing-default',
    })
  })

  it('returns the active profile for a configured registered ID', async () => {
    vi.stubEnv('VITE_APP_ORGANIZATION_PROFILE', 'sal')
    vi.resetModules()
    const profile = await import('@/organization/profile')

    expect(profile.getActiveOrganizationProfile().id).toBe('sal')
  })

  it('throws instead of falling back when the active profile is invalid', async () => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv('VITE_APP_ORGANIZATION_PROFILE', 'unknown')
    vi.resetModules()
    const profile = await import('@/organization/profile')

    expect(profile.getActiveOrganizationProfile).toThrow(
      'Invalid organization profile "unknown" (unknown).',
    )
    expect(logError).toHaveBeenCalledWith('Invalid organization profile configuration.', {
      id: 'unknown',
      reason: 'unknown',
    })
  })
})
