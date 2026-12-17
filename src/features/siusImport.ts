import { defineFeature } from '@/features/registry'
import messages from '@/i18n/features/siusImport'

export const siusImportFeature = defineFeature({
  id: 'sius-import',
  messages,
  routes: [],
  resultImportFormats: [
    {
      id: 'sius',
      labelKey: 'sius.format',
      extensions: ['.csv'],
      invalidFileKey: 'sius.invalid_file',
      requiresDefaultCategory: true,
      // The parser is downloaded only when a SIUS file is imported.
      read: async (file) => (await import('@/utils/siusImport')).readSiusFile(file),
    },
  ],
})
