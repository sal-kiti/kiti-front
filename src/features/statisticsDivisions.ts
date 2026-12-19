import { defineFeature } from '@/features/registry'
import messages from '@/i18n/features/statisticsDivisions'

/** Lets the statistics search filter by division, which also narrows the category list. */
export const statisticsDivisionsFeature = defineFeature({
  id: 'statistics-divisions',
  messages,
  routes: [],
  statisticsFilters: ['division'],
})
