import type { RouteRecordRaw } from 'vue-router'
import type { FeatureContribution } from '@/features/registry'

export const pohjolanMaljaRoute: RouteRecordRaw = {
  path: 'statistics/malja',
  name: 'statistics-malja',
  component: () => import('@/pages/StatisticsPohjolanMalja.vue'),
  meta: { titleKey: 'stats.pohjolan_malja', requiresAuth: true },
}

export const pohjolanMaljaFeature: FeatureContribution = Object.freeze({
  id: 'pohjolan-malja',
  routes: Object.freeze([pohjolanMaljaRoute]),
  statisticsLink: Object.freeze({
    routeName: 'statistics-malja',
    titleKey: 'stats.pohjolan_malja',
    visibility: 'staff',
  }),
})
