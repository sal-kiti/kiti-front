import { defineFeature } from '@/features/registry'
import messages from '@/i18n/features/divari'

export const divariFeature = defineFeature({
  id: 'divari',
  messages,
  routes: [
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
  ],
  navigationLink: { routeName: 'divari', titleKey: 'divari.title', visibility: 'public' },
})
