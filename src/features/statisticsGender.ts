import { defineFeature } from '@/features/registry'
import messages from '@/i18n/features/statisticsGender'

/** Lets the statistics search filter by the athletes' gender among its extra fields. */
export const statisticsGenderFeature = defineFeature({
  id: 'statistics-gender',
  messages,
  routes: [],
  statisticsFilters: ['gender'],
})
