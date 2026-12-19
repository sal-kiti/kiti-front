import { describe, expect, it, vi } from 'vitest'
import { defineOrganizationProfile, isSectionEnabled } from '@/organization/profile'
import { getActiveOrganizationProfile } from '@/organization/active'
import {
  organizationProfileModules,
  resolveOrganizationProfileModule,
  testProfileBuildGuard,
} from '@/organization/profileSelection'
import salProfile from '@/organization/profiles/sal'
import sjalProfile from '@/organization/profiles/sjal'
import e2eFixtureProfile from '@/organization/testing/e2eFixtureProfile'
import { buildFeature, buildProfile } from '../fixtures/features'

// Home pages import modules that create the real i18n instance.
vi.unmock('vue-i18n')

const production = { enableTestProfile: false }

describe('organization profile selection', () => {
  it('bundles the SAL profile when no profile is configured', () => {
    expect(resolveOrganizationProfileModule(undefined, production)).toBe(
      'src/organization/profiles/sal.ts',
    )
  })

  it.each(Object.entries(organizationProfileModules))(
    'bundles the registered %s profile module',
    (profileId, module) => {
      expect(resolveOrganizationProfileModule(profileId, production)).toBe(module)
    },
  )

  it.each(['', 'SAL', ' two words ', 'not/a/profile'])(
    'fails the build for a malformed profile ID: %j',
    (profileId) => {
      expect(() => resolveOrganizationProfileModule(profileId, production)).toThrow(
        `Malformed organization profile "${profileId}".`,
      )
    },
  )

  it('fails the build for an unknown profile instead of falling back to SAL', () => {
    expect(() => resolveOrganizationProfileModule('unknown', production)).toThrow(
      'Unknown organization profile "unknown". Registered profiles: sal, sjal.',
    )
  })

  it('keeps the test-only fixture profile unavailable without its flag', () => {
    expect(() => resolveOrganizationProfileModule('e2e-fixture', production)).toThrow(
      'Unknown organization profile "e2e-fixture"',
    )
  })

  it('selects the fixture profile when its flag is enabled', () => {
    expect(resolveOrganizationProfileModule('e2e-fixture', { enableTestProfile: true })).toBe(
      'src/organization/testing/e2eFixtureProfile.ts',
    )
  })
})

describe('test profile build guard', () => {
  const resolve = (profileModule: string, command: 'build' | 'serve') => () =>
    testProfileBuildGuard(profileModule).configResolved({ command })

  it('fails a production build that would bundle a test-only profile', () => {
    expect(resolve('src/organization/testing/e2eFixtureProfile.ts', 'build')).toThrow(
      'The test-only profile "src/organization/testing/e2eFixtureProfile.ts" cannot be built for production.',
    )
  })

  it('allows the test-only profile on the development server', () => {
    expect(resolve('src/organization/testing/e2eFixtureProfile.ts', 'serve')).not.toThrow()
  })

  it.each(Object.values(organizationProfileModules))('allows building %s', (profileModule) => {
    expect(resolve(profileModule, 'build')).not.toThrow()
  })
})

describe('organization profiles', () => {
  it('provides the build-selected profile', () => {
    expect(getActiveOrganizationProfile()).toBe(salProfile)
  })

  it('freezes a profile and rejects a feature enabled twice', () => {
    const profile = defineOrganizationProfile(buildProfile({ id: 'fixture' }))
    expect(Object.isFrozen(profile)).toBe(true)
    expect(Object.isFrozen(profile.features)).toBe(true)
    expect(Object.isFrozen(profile.branding)).toBe(true)

    const hiding = defineOrganizationProfile(buildProfile({ hiddenSections: ['records'] }))
    expect(Object.isFrozen(hiding.hiddenSections)).toBe(true)

    const feature = buildFeature()
    expect(() =>
      defineOrganizationProfile(buildProfile({ id: 'fixture', features: [feature, feature] })),
    ).toThrow('Organization profile "fixture" enables a feature more than once.')
  })

  it('defines SAL with its own features and federation link', () => {
    expect(salProfile.features.map((feature) => feature.id)).toEqual([
      'pohjolan-malja',
      'pelias',
      'sius-import',
    ])
    expect(salProfile).toMatchObject({
      id: 'sal',
      branding: { destination: 'https://www.ampumaurheiluliitto.fi/' },
      translationOverrides: {},
    })
  })

  it('shows shared sections unless the profile hides them', () => {
    expect(isSectionEnabled(salProfile, 'records')).toBe(true)
    expect(isSectionEnabled(buildProfile({ hiddenSections: [] }), 'records')).toBe(true)
    expect(isSectionEnabled(sjalProfile, 'records')).toBe(false)
  })

  it('defines SJAL with Divari, rankings, statistics filters and its own wording', () => {
    expect(sjalProfile.features.map((feature) => feature.id)).toEqual([
      'divari',
      'sjal-ranking',
      'statistics-divisions',
      'statistics-gender',
    ])
    expect(sjalProfile).toMatchObject({
      id: 'sjal',
      branding: { destination: 'https://www.sjal.fi/' },
      translationOverrides: { en: { app_title: 'Tilasto' }, fi: { app_title: 'Tilasto' } },
    })
  })

  it.each([
    ['SAL', salProfile, 'IndexPage'],
    ['SJAL', sjalProfile, 'SjalHomePage'],
    ['fixture', e2eFixtureProfile, 'E2eFixtureHomePage'],
  ])('loads the %s home page', async (_name, profile, file) => {
    const { default: page } = await profile.homePage()
    expect((page as { __file?: string }).__file).toContain(`${file}.vue`)
  })

  it('defines the fixture profile without features or logo', () => {
    expect(e2eFixtureProfile).toMatchObject({
      id: 'e2e-fixture',
      features: [],
      branding: { logo: null },
      translationOverrides: { en: { app_title: 'Fixture Kiti' } },
    })
  })
})
