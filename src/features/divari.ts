import type { FeatureContribution } from '@/features/registry'

export const divariFeature: FeatureContribution = Object.freeze({
  id: 'divari',
  routes: Object.freeze([
    {
      path: 'divari',
      name: 'divari',
      component: () => import('@/pages/DivariIndex.vue'),
      meta: { titleKey: 'divari.title', requiresAuth: false },
    },
    {
      path: 'divari/competition/add',
      name: 'divari-competition-add',
      component: () => import('@/pages/DivariCompetitionCreate.vue'),
      meta: { titleKey: 'divari.competition_add', requiresAuth: true },
    },
    {
      path: 'divari/competition/:id',
      name: 'divari-competition',
      component: () => import('@/pages/DivariCompetition.vue'),
      meta: { titleKey: 'divari.competition', requiresAuth: false },
    },
    {
      path: 'divari/import/:id',
      name: 'divari-import',
      component: () => import('@/pages/DivariImport.vue'),
      meta: { titleKey: 'divari.import', requiresAuth: true },
    },
  ]),
  navigationLink: Object.freeze({
    routeName: 'divari',
    titleKey: 'divari.title',
    visibility: 'public',
  }),
})
