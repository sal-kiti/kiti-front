import { config } from '@vue/test-utils'
import { vi } from 'vitest'
import type * as QuasarModule from 'quasar'
import { installQuasarPlugin } from '@quasar/quasar-app-extension-testing-unit-vitest'
import { mockLocale, mockT } from './tests/support/i18n'

installQuasarPlugin()

if (typeof globalThis.ResizeObserver === 'undefined') {
  vi.stubGlobal(
    'ResizeObserver',
    class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
}

config.global.directives = {
  ...(config.global.directives ?? {}),
  closePopup: {},
}

vi.mock('quasar', async () => {
  const actual = await vi.importActual<typeof QuasarModule>('quasar')

  return {
    ...actual,
    Notify: {
      ...actual.Notify,
      create: vi.fn(),
    },
  }
})

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    locale: mockLocale,
    t: mockT,
  }),
}))
