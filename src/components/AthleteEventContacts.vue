<template>
  <section aria-labelledby="athlete-contacts-heading" :aria-busy="loading">
    <h2 id="athlete-contacts-heading">{{ $t('contact.title') }}</h2>
    <p>{{ $t('contact.visibility') }}</p>
    <p v-if="loading" aria-live="polite" aria-atomic="true">{{ $t('contact.loading') }}</p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t('error_loading') }}
      <template #action><q-btn flat :label="$t('retry')" @click="load" /></template>
    </q-banner>
    <p v-else-if="contacts.length === 0" aria-live="polite" aria-atomic="true">
      {{ $t('contact.empty') }}
    </p>
    <div v-else class="contacts-table">
      <table>
        <thead>
          <tr>
            <th
              v-for="column in columns"
              :key="column.key"
              scope="col"
              :aria-sort="
                sortKey === column.key ? (descending ? 'descending' : 'ascending') : undefined
              "
            >
              <button type="button" class="sort-button" @click="toggle(column.key)">
                {{ $t(column.label, 1) }}
                <span aria-hidden="true">{{
                  sortKey === column.key ? (descending ? '▼' : '▲') : '↕'
                }}</span>
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="contact in sorted" :key="contact.id" class="clickable-row">
            <td>{{ contact.event_info.date_start }}</td>
            <td>
              <router-link
                class="row-link"
                :to="{ name: 'event-details', params: { id: contact.event } }"
              >
                {{ contact.event_info.name }}
              </router-link>
            </td>
            <td>{{ $t(`contact.${contact.type}`) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import eventsAPI from '@/services/kiti/events'
import type { components } from '@/services/kiti/schema'
import { useTableSort } from '@/composables/useTableSort'

const props = defineProps<{ athleteId: number }>()
const { locale } = useI18n()
const contacts = ref<components['schemas']['EventContact'][]>([])
const columns = [
  { key: 'date', label: 'date' },
  { key: 'event', label: 'event.title' },
  { key: 'type', label: 'contact.type' },
] as const
const {
  key: sortKey,
  descending,
  sorted,
  toggle,
} = useTableSort(
  contacts,
  {
    date: (contact) => contact.event_info.date_start,
    event: (contact) => contact.event_info.name,
    type: (contact) => contact.type,
  },
  'date',
  true,
  locale,
)
const loading = ref(false)
const error = ref(false)
let generation = 0

async function load() {
  const request = ++generation
  const athlete = props.athleteId
  const all: components['schemas']['EventContact'][] = []
  loading.value = true
  error.value = false
  contacts.value = []
  try {
    let count: number
    do {
      const page = await eventsAPI.getEventContacts({ athlete, limit: 100, offset: all.length })
      if (request !== generation) return
      count = page.count
      if (page.results.length === 0 && all.length < count) {
        throw new Error('Incomplete event contacts response')
      }
      all.push(...page.results)
    } while (all.length < count)
    contacts.value = all
  } catch {
    if (request === generation) error.value = true
  } finally {
    if (request === generation) loading.value = false
  }
}

watch([() => props.athleteId, locale], () => void load(), { immediate: true })
onUnmounted(() => {
  generation++
})
</script>

<style scoped>
.contacts-table {
  overflow-x: auto;
}
table {
  border-collapse: collapse;
  width: 100%;
}
th,
td {
  border-bottom: 1px solid currentColor;
  padding: 0.5rem;
  text-align: left;
}
</style>
