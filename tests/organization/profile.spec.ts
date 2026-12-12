import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  resolveOrganizationProfile,
  salProfile,
  type OrganizationProfile,
} from '@/organization/profile'

const fixtureProfile: OrganizationProfile = {
  id: 'fixture',
  homePageId: 'fixture',
  enabledFeatureIds: [],
  branding: {
    nameKey: 'federation_name',
    logo: '/fixture-logo.svg',
    logoAltTextKey: 'federation_name',
    destination: 'https://fixture.example.test/',
  },
  translationOverrides: {
    en: { app_title: 'Fixture Kiti', home: { heading: 'Fixture home' } },
    fi: { app_title: 'Fixture Kiti FI' },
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

  it('registers the SJAL profile with Divari enabled', async () => {
    vi.stubEnv('VITE_APP_ORGANIZATION_PROFILE', 'sjal')
    vi.resetModules()
    const profile = await import('@/organization/profile')

    expect(profile.getActiveOrganizationProfile()).toMatchObject({
      id: 'sjal',
      homePageId: 'sjal',
      enabledFeatureIds: ['divari', 'sjal-ranking'],
      branding: { destination: '/' },
      translationOverrides: {
        en: { app_title: 'Tilasto' },
        fi: { app_title: 'Tilasto' },
      },
    })
  })

  it('selects a registered fixture profile', () => {
    expect(
      resolveOrganizationProfile(
        'fixture',
        { sal: salProfile, fixture: fixtureProfile },
        { default: {}, fixture: {} },
      ),
    ).toEqual({ status: 'ready', profile: fixtureProfile })
  })

  it('rejects a profile that refers to an unregistered home page', () => {
    expect(
      resolveOrganizationProfile('fixture', { fixture: fixtureProfile }, { default: {} }),
    ).toEqual({
      status: 'invalid',
      requestedId: 'fixture',
      reason: 'unknown-home-page',
    })
  })

  it('rejects an unknown or duplicate enabled feature ID', () => {
    expect(
      resolveOrganizationProfile(
        'fixture',
        { fixture: { ...fixtureProfile, enabledFeatureIds: ['missing'] } },
        { fixture: {} },
      ),
    ).toMatchObject({ status: 'invalid', reason: 'unknown-feature' })

    expect(
      resolveOrganizationProfile(
        'fixture',
        { fixture: { ...fixtureProfile, enabledFeatureIds: ['pohjolan-malja', 'pohjolan-malja'] } },
        { fixture: {} },
      ),
    ).toMatchObject({ status: 'invalid', reason: 'unknown-feature' })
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

  it('registers the E2E fixture profile only when its development flag is enabled', async () => {
    vi.stubEnv('VITE_APP_ENABLE_TEST_PROFILE', 'true')
    vi.stubEnv('VITE_APP_ORGANIZATION_PROFILE', 'e2e-fixture')
    vi.resetModules()
    const profile = await import('@/organization/profile')
    const homePages = await import('@/organization/homePages')

    expect(profile.organizationProfileResolution).toMatchObject({
      status: 'ready',
      profile: { id: 'e2e-fixture', enabledFeatureIds: [] },
    })
    expect(homePages.resolveHomePageLoader('e2e-fixture')).toBeDefined()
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
