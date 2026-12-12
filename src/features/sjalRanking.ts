import type { FeatureContribution } from '@/features/registry'

export const sjalRankingFeature: FeatureContribution = {
  id: 'sjal-ranking',
  routes: [
    {
      path: 'statistics/ranking',
      name: 'statistics-ranking',
      component: () => import('@/pages/StatisticsRanking.vue'),
      meta: { titleKey: 'sjal.ranking' },
    },
  ],
  statisticsLink: {
    routeName: 'statistics-ranking',
    titleKey: 'sjal.ranking',
    visibility: 'public',
  },
}
