import logo from '@/assets/sjal_logo.png'
import { divariFeature } from '@/features/divari'
import { sjalRankingFeature } from '@/features/sjalRanking'
import { statisticsDivisionsFeature } from '@/features/statisticsDivisions'
import { defineOrganizationProfile } from '@/organization/profile'
import translationOverrides from '@/i18n/profiles/sjal'

export default defineOrganizationProfile({
  id: 'sjal',
  homePage: () => import('@/pages/SjalHomePage.vue'),
  features: [divariFeature, sjalRankingFeature, statisticsDivisionsFeature],
  hiddenSections: ['records'],
  branding: {
    nameKey: 'federation_name',
    logo,
    logoAltTextKey: 'federation_name',
    destination: 'https://www.sjal.fi/',
  },
  translationOverrides,
})
