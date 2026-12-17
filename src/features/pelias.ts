import { defineFeature } from '@/features/registry'
import messages from '@/i18n/features/pelias'

export const peliasFeature = defineFeature({
  id: 'pelias',
  messages,
  routes: [
    {
      path: 'pelias/import',
      name: 'result-import-pelias',
      component: () => import('@/pages/PeliasImport.vue'),
      meta: { titleKey: 'pelias.title', requiresAuth: true },
    },
  ],
  infoLink: {
    routeName: 'result-import-pelias',
    titleKey: 'pelias.title',
    descriptionKey: 'pelias.description',
    linkKey: 'pelias.title',
    visibility: 'authenticated',
  },
})
