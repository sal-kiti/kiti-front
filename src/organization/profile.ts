import salLogo from '@/assets/logo.png'
import type messages from '@/i18n'
import { homePageRegistry } from '@/organization/homePages'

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
      reason: 'malformed' | 'unknown' | 'missing-default' | 'unknown-home-page'
    }>

export const salProfile: OrganizationProfile = Object.freeze({
  id: 'sal',
  homePageId: 'default',
  branding: Object.freeze({
    nameKey: 'federation_name',
    logo: salLogo,
    logoAltTextKey: 'federation_name',
    destination: 'https://www.ampumaurheiluliitto.fi/',
  }),
  translationOverrides: Object.freeze({}),
})

const registeredProfiles: Readonly<Record<string, OrganizationProfile>> = Object.freeze({
  sal: salProfile,
})

export function resolveOrganizationProfile(
  profileId: string | undefined,
  profiles: Readonly<Record<string, OrganizationProfile>> = registeredProfiles,
  homePages: Readonly<Record<string, unknown>> = homePageRegistry,
): OrganizationProfileResolution {
  const requestedId = profileId ?? 'sal'

  if (!/^[a-z][a-z0-9-]*$/.test(requestedId)) {
    return { status: 'invalid', requestedId, reason: 'malformed' }
  }

  const selectedId = profileId === undefined ? 'sal' : profileId
  const profile = profiles[selectedId]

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
