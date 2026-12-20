<script setup lang="ts">
import { ref, watch } from 'vue'
import {
  getSjalRanking,
  type SjalRankingQuery,
  type SjalRankingRow,
} from '@/services/kiti/statistics'

const props = defineProps<{ query: SjalRankingQuery; compact?: boolean }>()
const rows = ref<SjalRankingRow[]>([])
const loading = ref(false)
const error = ref(false)
let requestId = 0

async function load() {
  const request = ++requestId
  loading.value = true
  error.value = false
  rows.value = []
  try {
    const result = await getSjalRanking(props.query)
    if (request === requestId) rows.value = result
  } catch {
    if (request === requestId) error.value = true
  } finally {
    if (request === requestId) loading.value = false
  }
}

watch(() => props.query, load, { immediate: true })
</script>

<template>
  <div :aria-busy="loading">
    <output v-if="loading" class="block q-my-md" aria-live="polite">{{
      $t('sjal.loading')
    }}</output>
    <q-banner v-else-if="error" class="text-negative" role="alert">
      {{ $t('sjal.error') }}
      <template #action><q-btn flat :label="$t('retry')" @click="load" /></template>
    </q-banner>
    <p v-else-if="!rows.length">{{ $t('sjal.empty') }}</p>
    <div v-else class="ranking-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">{{ $t('sjal.rank') }}</th>
            <th scope="col">{{ $t('athlete', 1) }}</th>
            <th scope="col">{{ $t('stats.club') }}</th>
            <th scope="col">{{ $t('stats.result') }}</th>
            <th v-if="!compact" scope="col">{{ $t('sjal.competitions') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.athlete.id" class="clickable-row">
            <td>{{ row.rank }}</td>
            <td>
              <router-link
                class="row-link"
                :to="{ name: 'athlete-details', params: { id: row.athlete.id } }"
              >
                {{ row.athlete.first_name }} {{ row.athlete.last_name }}
              </router-link>
            </td>
            <td>{{ row.athlete.organization }}</td>
            <td>{{ row.result }}</td>
            <td v-if="!compact">{{ row.competitions }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.ranking-scroll {
  overflow-x: auto;
  max-width: 100%;
}
table {
  border-collapse: collapse;
  width: 100%;
  text-align: left;
}
th,
td {
  padding: 0.4rem;
  border-bottom: 1px solid currentColor;
}
</style>
