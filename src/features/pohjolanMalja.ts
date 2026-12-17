import { defineFeature } from '@/features/registry'

export const pohjolanMaljaFeature = defineFeature({
  id: 'pohjolan-malja',
  routes: [
    {
      path: 'statistics/malja',
      name: 'statistics-malja',
      component: () => import('@/pages/StatisticsPohjolanMalja.vue'),
      meta: { titleKey: 'stats.pohjolan_malja', requiresAuth: true },
    },
  ],
  statisticsLink: {
    routeName: 'statistics-malja',
    titleKey: 'stats.pohjolan_malja',
    visibility: 'staff',
  },
})
