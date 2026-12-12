import salLogo from '@/assets/logo.png'
import sjalLogo from '@/assets/sjal_logo.png'
import type messages from '@/i18n'
import { homePageRegistry } from '@/organization/homePages'
import { featureRegistry } from '@/features/registry'

export type MessageLanguages = keyof typeof messages
export type MessageSchema = (typeof messages)['en']
type DeepPartial<T> = T extends string
  ? string
  : T extends object
    ? { readonly [K in keyof T]?: DeepPartial<T[K]> }
    : never

export type OrganizationProfile = Readonly<{
  id: string
  homePageId: string
  enabledFeatureIds: readonly string[]
  branding: Readonly<{
    nameKey: 'federation_name'
    logo: string | null
    logoAltTextKey: 'federation_name'
    destination?: string
  }>
  translationOverrides: Readonly<Partial<Record<MessageLanguages, DeepPartial<MessageSchema>>>>
}>

export type OrganizationProfileResolution =
  | Readonly<{ status: 'ready'; profile: OrganizationProfile }>
  | Readonly<{
      status: 'invalid'
      requestedId: string
      reason: 'malformed' | 'unknown' | 'missing-default' | 'unknown-home-page' | 'unknown-feature'
    }>

export const salProfile: OrganizationProfile = Object.freeze({
  id: 'sal',
  homePageId: 'default',
  enabledFeatureIds: Object.freeze(['pohjolan-malja']),
  branding: Object.freeze({
    nameKey: 'federation_name',
    logo: salLogo,
    logoAltTextKey: 'federation_name',
    destination: 'https://www.ampumaurheiluliitto.fi/',
  }),
  translationOverrides: Object.freeze({}),
})

const enableE2eFixtureProfile =
  import.meta.env.DEV && String(import.meta.env.VITE_APP_ENABLE_TEST_PROFILE) === 'true'

const registeredProfiles: Readonly<Record<string, OrganizationProfile>> = Object.freeze({
  sal: salProfile,
  sjal: Object.freeze({
    id: 'sjal',
    homePageId: 'sjal',
    enabledFeatureIds: Object.freeze(['divari', 'sjal-ranking']),
    branding: Object.freeze({
      nameKey: 'federation_name',
      logo: sjalLogo,
      logoAltTextKey: 'federation_name',
      destination: '/',
    }),
    translationOverrides: Object.freeze({
      en: {
        app_title: 'Tilasto',
        federation_name: 'Finnish Archery Association',
        home: {
          heading: 'SJAL Statistics Service',
          description: "Finnish Archery Association's results and statistics.",
        },
      },
      fi: {
        app_title: 'Tilasto',
        federation_name: 'Suomen Jousiampujain Liitto',
        home: {
          heading: 'SJAL Tilastopalvelu',
          description: 'Suomen Jousiampujain Liiton kilpailutulokset ja tilastot.',
        },
      },
    }),
  }),
  ...(enableE2eFixtureProfile
    ? {
        'e2e-fixture': Object.freeze({
          id: 'e2e-fixture',
          homePageId: 'e2e-fixture',
          enabledFeatureIds: Object.freeze([]),
          branding: Object.freeze({
            nameKey: 'federation_name',
            logo: null,
            logoAltTextKey: 'federation_name',
          }),
          translationOverrides: Object.freeze({
            en: {
              app_title: 'Fixture Kiti',
              federation_name: 'Fixture Federation',
              home: {
                title: 'Fixture Home',
                heading: 'Fixture home page',
                description: 'A test-only organization profile.',
              },
            },
            fi: {
              app_title: 'Testi-Kiti',
              federation_name: 'Testiliitto',
              home: {
                title: 'Testikoti',
                heading: 'Testiprofiilin etusivu',
                description: 'Vain testeissä käytettävä organisaatioprofiili.',
              },
            },
          }),
        }),
      }
    : {}),
})

export function resolveOrganizationProfile(
  profileId: string | undefined,
  profiles: Readonly<Record<string, OrganizationProfile>> = registeredProfiles,
  homePages: Readonly<Record<string, unknown>> = homePageRegistry,
  features: Readonly<Record<string, unknown>> = featureRegistry,
): OrganizationProfileResolution {
  const requestedId = profileId ?? 'sal'

  if (!/^[a-z][a-z0-9-]*$/.test(requestedId)) {
    return { status: 'invalid', requestedId, reason: 'malformed' }
  }

  const profile = profiles[requestedId]

  if (!profile) {
    return {
      status: 'invalid',
      requestedId,
      reason: profileId === undefined ? 'missing-default' : 'unknown',
    }
  }

  if (!Object.hasOwn(homePages, profile.homePageId)) {
    return { status: 'invalid', requestedId, reason: 'unknown-home-page' }
  }

  if (
    new Set(profile.enabledFeatureIds).size !== profile.enabledFeatureIds.length ||
    profile.enabledFeatureIds.some((featureId) => !Object.hasOwn(features, featureId))
  ) {
    return { status: 'invalid', requestedId, reason: 'unknown-feature' }
  }

  return { status: 'ready', profile }
}

export const organizationProfileResolution = resolveOrganizationProfile(
  import.meta.env.VITE_APP_ORGANIZATION_PROFILE,
)

if (organizationProfileResolution.status === 'invalid') {
  console.error('Invalid organization profile configuration.', {
    id: organizationProfileResolution.requestedId,
    reason: organizationProfileResolution.reason,
  })
}

export function getActiveOrganizationProfile(): OrganizationProfile {
  if (organizationProfileResolution.status === 'invalid') {
    throw new Error(
      `Invalid organization profile "${organizationProfileResolution.requestedId}" (${organizationProfileResolution.reason}).`,
    )
  }

  return organizationProfileResolution.profile
}
