import '@/organization/profile'
import { defineBoot } from '#q-app'
import { createI18n } from 'vue-i18n'
import { Lang } from 'quasar'

import messages from '@/i18n'

export type MessageLanguages = keyof typeof messages
export type MessageSchema = (typeof messages)['en']

import langEn from 'quasar/lang/en-GB'
import langFi from 'quasar/lang/fi'

// See https://vue-i18n.intlify.dev/guide/advanced/typescript.html#global-resource-schema-type-definition
/* eslint-disable @typescript-eslint/no-empty-object-type */
declare module 'vue-i18n' {
  export interface DefineLocaleMessage extends MessageSchema {}
  export interface DefineDateTimeFormat {}
  export interface DefineNumberFormat {}
}
/* eslint-enable @typescript-eslint/no-empty-object-type */

const getDefaultLanguage = (): MessageLanguages => {
  const storedLanguage = localStorage.getItem('language')
  if (storedLanguage === 'en' || storedLanguage === 'fi') {
    return storedLanguage
  }

  const browserLanguage = navigator.language.split('-')[0]
  if (browserLanguage === 'en' || browserLanguage === 'fi') {
    return browserLanguage
  }

  return 'en'
}

export const i18n = createI18n<{ message: MessageSchema }, MessageLanguages, false>({
  locale: getDefaultLanguage(),
  legacy: false,
  fallbackLocale: 'en',
  messages,
})

export default defineBoot(({ app }) => {
  app.use(i18n)
  // Quasar's language-pack and Lang.set declarations disagree on formatNumber.
  Lang.set((i18n.global.locale.value === 'fi' ? langFi : langEn) as Parameters<typeof Lang.set>[0])

  app.config.globalProperties.$setLanguage = (language: MessageLanguages) => {
    if (messages[language]) {
      i18n.global.locale.value = language
      localStorage.setItem('language', language)
      // Quasar's language-pack and Lang.set declarations disagree on formatNumber.
      Lang.set((language === 'fi' ? langFi : langEn) as Parameters<typeof Lang.set>[0])
    }
  }
})
