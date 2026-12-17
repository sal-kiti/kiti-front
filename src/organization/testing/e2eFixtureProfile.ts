import { defineOrganizationProfile } from '@/organization/profile'
import translationOverrides from '@/i18n/profiles/e2eFixture'

export default defineOrganizationProfile({
  id: 'e2e-fixture',
  homePage: () => import('@/organization/testing/E2eFixtureHomePage.vue'),
  features: [],
  branding: {
    nameKey: 'federation_name',
    logo: null,
    logoAltTextKey: 'federation_name',
  },
  translationOverrides,
})
