import type messages from '@/i18n'
import type { FeatureContribution } from '@/features/registry'
import type { HomePageLoader } from '@/organization/homePages'

export type MessageLanguages = keyof typeof messages
export type MessageSchema = (typeof messages)['en']
type DeepPartial<T> = T extends string
  ? string
  : T extends object
    ? { readonly [K in keyof T]?: DeepPartial<T[K]> }
    : never

/** Shared sections that a profile can leave out when the organization does not use them. */
export type OptionalSection = 'records'

export type OrganizationProfile = Readonly<{
  id: string
  homePage: HomePageLoader
  features: readonly FeatureContribution[]
  hiddenSections?: readonly OptionalSection[]
  branding: Readonly<{
    nameKey: 'federation_name'
    logo: string | null
    logoAltTextKey: 'federation_name'
    destination?: string
  }>
  translationOverrides: Readonly<Partial<Record<MessageLanguages, DeepPartial<MessageSchema>>>>
}>

/** Freezes a profile and rejects one that enables the same feature twice. */
export function defineOrganizationProfile(profile: OrganizationProfile): OrganizationProfile {
  const featureIds = profile.features.map((feature) => feature.id)
  if (new Set(featureIds).size !== featureIds.length) {
    throw new Error(`Organization profile "${profile.id}" enables a feature more than once.`)
  }

  return Object.freeze({
    ...profile,
    features: Object.freeze([...profile.features]),
    ...(profile.hiddenSections && {
      hiddenSections: Object.freeze([...profile.hiddenSections]),
    }),
    branding: Object.freeze({ ...profile.branding }),
    translationOverrides: Object.freeze({ ...profile.translationOverrides }),
  })
}

/** Whether the profile shows a shared section: its route, menu item and home page link. */
export function isSectionEnabled(
  profile: Pick<OrganizationProfile, 'hiddenSections'>,
  section: OptionalSection,
): boolean {
  return !profile.hiddenSections?.includes(section)
}
