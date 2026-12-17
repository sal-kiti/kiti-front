import logo from '@/assets/sjal_logo.png'
import { divariFeature } from '@/features/divari'
import { sjalRankingFeature } from '@/features/sjalRanking'
import { defineOrganizationProfile } from '@/organization/profile'

export default defineOrganizationProfile({
  id: 'sjal',
  homePage: () => import('@/pages/SjalHomePage.vue'),
  features: [divariFeature, sjalRankingFeature],
  branding: {
    nameKey: 'federation_name',
    logo,
    logoAltTextKey: 'federation_name',
    destination: '/',
  },
  translationOverrides: {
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
  },
})
