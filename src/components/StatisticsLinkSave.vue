<template>
  <section aria-labelledby="save-statistics-heading">
    <h2 id="save-statistics-heading">{{ $t('stats.save_link') }}</h2>
    <q-banner v-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t(error) }}
      <ul v-if="validationErrors.length">
        <li v-for="message in validationErrors" :key="message">{{ message }}</li>
      </ul>
    </q-banner>
    <p v-if="savedId !== null" aria-live="polite" aria-atomic="true">
      {{ $t('stats.saved') }}
      <router-link :to="{ name: 'statistics-links', params: { id: savedId } }">
        {{ $t('stats.saved_links') }}
      </router-link>
    </p>
    <form v-else class="save-form" @submit.prevent="save">
      <q-input v-model="name" :label="$t('stats.link_name')" maxlength="255" required outlined />
      <q-input v-model="group" :label="$t('stats.group_name')" maxlength="255" required outlined />
      <q-input v-model="description" :label="$t('description')" outlined />
      <q-input
        v-model="highlight"
        :label="$t('stats.highlight')"
        type="number"
        min="0"
        max="32767"
        step="1"
        outlined
      />
      <q-btn type="submit" color="primary" :disable="saving" :label="$t('stats.save')" />
      <span v-if="saving" aria-live="polite" aria-atomic="true">{{ $t('stats.saving') }}</span>
    </form>
  </section>
</template>

<script setup lang="ts">
import axios from 'axios'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  createStatisticsLink,
  statisticsLinkQuery,
  type StatisticsQuery,
} from '@/services/kiti/statistics'

const props = defineProps<{ query: StatisticsQuery }>()
const router = useRouter()
const name = ref('')
const group = ref('')
const description = ref('')
const highlight = ref('')
const saving = ref(false)
const savedId = ref<number | null>(null)
const error = ref('')
const validationErrors = ref<string[]>([])

function statisticsSaveError(err: unknown) {
  const denied = axios.isAxiosError(err) && [401, 403].includes(err.response?.status ?? 0)
  return denied ? 'stats.permission_denied' : 'stats.save_failed'
}

function setValidationErrors(err: unknown) {
  if (!axios.isAxiosError(err) || err.response?.status !== 400) return
  const data: unknown = err.response.data
  if (!data || typeof data !== 'object' || Array.isArray(data)) return
  validationErrors.value = Object.entries(data).flatMap(([field, messages]) =>
    fieldValidationMessages(field, messages),
  )
}

async function openSavedLink() {
  if (savedId.value === null) return
  try {
    await router.push({ name: 'statistics-links', params: { id: savedId.value } })
  } catch (err) {
    console.error('Failed to open saved statistics:', err)
    error.value = 'stats.navigation_failed'
  }
}

async function save() {
  if (saving.value) return
  saving.value = true
  error.value = ''
  validationErrors.value = []
  try {
    const saved = await createStatisticsLink({
      name: name.value,
      group: group.value,
      description: description.value,
      highlight: highlight.value === '' ? null : Number(highlight.value),
      link: statisticsLinkQuery(props.query),
    })
    savedId.value = saved.id
  } catch (err) {
    error.value = statisticsSaveError(err)
    setValidationErrors(err)
  } finally {
    saving.value = false
  }
  await openSavedLink()
}

function fieldValidationMessages(field: string, messages: unknown): string[] {
  if (Array.isArray(messages)) {
    return messages
      .filter((message): message is string => typeof message === 'string')
      .map((message) => `${field}: ${message}`)
  }
  return typeof messages === 'string' ? [`${field}: ${messages}`] : []
}
</script>

<style scoped>
.save-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  align-items: start;
  gap: 1rem;
  margin-bottom: 1.5rem;
}
</style>
