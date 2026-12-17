import activeProfile from '#organization-profile'
import type { OrganizationProfile } from '@/organization/profile'

/** The profile selected at build time; other profiles are not part of the build. */
export function getActiveOrganizationProfile(): OrganizationProfile {
  return activeProfile
}
