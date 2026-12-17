import logo from '@/assets/logo.png'
import { peliasFeature } from '@/features/pelias'
import { pohjolanMaljaFeature } from '@/features/pohjolanMalja'
import { siusImportFeature } from '@/features/siusImport'
import { defineOrganizationProfile } from '@/organization/profile'

export default defineOrganizationProfile({
  id: 'sal',
  homePage: () => import('@/pages/IndexPage.vue'),
  features: [pohjolanMaljaFeature, peliasFeature, siusImportFeature],
  branding: {
    nameKey: 'federation_name',
    logo,
    logoAltTextKey: 'federation_name',
    destination: 'https://www.ampumaurheiluliitto.fi/',
  },
  translationOverrides: {},
})
