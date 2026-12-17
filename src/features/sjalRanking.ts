import { defineFeature } from '@/features/registry'
import messages from '@/i18n/features/sjalRanking'

export const sjalRankingFeature = defineFeature({
  id: 'sjal-ranking',
  messages,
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
})
