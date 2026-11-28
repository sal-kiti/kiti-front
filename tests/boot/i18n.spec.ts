import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.unmock('vue-i18n')

import bootI18n, { i18n } from '@/boot/i18n'

describe('language boot', () => {
  afterEach(() => {
    i18n.global.locale.value = 'en'
    localStorage.removeItem('language')
    vi.restoreAllMocks()
  })

  it.each(['en', 'fi'] as const)(
    'initializes Quasar and the document language for %s',
    async (language) => {
      const app = createApp({})
      const router = createRouter({ history: createMemoryHistory(), routes: [] })
      i18n.global.locale.value = language

      await bootI18n({
        app,
        router,
        store: createPinia(),
        urlPath: '/',
        publicPath: '/',
        redirect: vi.fn(),
      })

      expect(document.documentElement.lang).toBe(language === 'en' ? 'en-GB' : 'fi')
    },
  )
})
