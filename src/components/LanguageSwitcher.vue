<template>
  <q-btn
    v-for="option in languageOptions"
    :key="option.value"
    v-close-popup
    clickable
    :class="customClass"
    :aria-label="`${option.value.toUpperCase()} ${option.label}`"
    :aria-pressed="locale === option.value"
    :lang="option.value"
    @click="changeLanguage(option.value)"
  >
    {{ option.value }}
  </q-btn>
</template>

<script setup lang="ts">
defineProps<{ customClass?: string }>()
import { Lang } from 'quasar'
import langEn from 'quasar/lang/en-GB'
import langFi from 'quasar/lang/fi'
import { useI18n } from 'vue-i18n'

const { locale } = useI18n({ useScope: 'global' })

type Language = 'en' | 'fi'

const languageOptions: { value: Language; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'fi', label: 'Suomi' },
]

function changeLanguage(newLanguage: Language) {
  locale.value = newLanguage
  localStorage.setItem('language', newLanguage)
  Lang.set((newLanguage === 'fi' ? langFi : langEn) as Parameters<typeof Lang.set>[0])
}
</script>
