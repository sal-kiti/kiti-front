import { defineOrganizationProfile } from '@/organization/profile'

export default defineOrganizationProfile({
  id: 'e2e-fixture',
  homePage: () => import('@/organization/testing/E2eFixtureHomePage.vue'),
  features: [],
  branding: {
    nameKey: 'federation_name',
    logo: null,
    logoAltTextKey: 'federation_name',
  },
  translationOverrides: {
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
  },
})
