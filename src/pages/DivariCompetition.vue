<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAppStore } from '@/stores/app'
import {
  getDivariCompetition,
  getDivariResults,
  type DivariCompetition,
  type DivariResult,
} from '@/services/kiti/divari'

const route = useRoute()
const { t } = useI18n()
const app = useAppStore()
const competition = ref<DivariCompetition | null>(null)
const results = ref<DivariResult[]>([])
const loading = ref(true)
const error = ref(false)

async function load() {
  loading.value = true
  error.value = false
  try {
    const id = Number(route.params.id)
    if (!Number.isInteger(id)) {
      throw new TypeError('Invalid competition id')
    }
    const [loadedCompetition, loadedResults] = await Promise.all([
      getDivariCompetition(id),
      getDivariResults(id),
    ])
    competition.value = loadedCompetition
    results.value = loadedResults
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <q-page class="q-pa-md" :aria-busy="loading">
    <q-banner v-if="error" class="bg-negative text-white" role="alert">
      {{ t('error_loading') }}
      <template #action>
        <q-btn flat :label="t('retry')" @click="load" />
      </template>
    </q-banner>

    <q-inner-loading :showing="loading">
      <q-spinner size="32px" :label="t('divari.loading')" />
    </q-inner-loading>

    <template v-if="!loading && !error && competition">
      <h1 class="text-h4">{{ competition.organization }}: {{ competition.date }}</h1>
      <q-btn
        v-if="app.editMode && competition.permissions.write"
        :to="{ name: 'divari-import', params: { id: competition.id } }"
        color="primary"
        :label="t('divari.import')"
        class="q-mb-md"
      />
      <p v-if="results.length === 0">{{ t('divari.no_results') }}</p>
      <div v-else class="results-table">
        <table>
          <thead>
            <tr>
              <th scope="col">{{ t('athlete', 1) }}</th>
              <th scope="col">{{ t('divari.bow_type') }}</th>
              <th scope="col">{{ t('divari.target_type') }}</th>
              <th scope="col">{{ t('divari.result') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in results" :key="item.id">
              <td>{{ item.athlete }}</td>
              <td>{{ item.bow_type ? t(`divari.bow_types.${item.bow_type}`) : '' }}</td>
              <td>{{ item.target_type }}</td>
              <td>{{ item.result }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </q-page>
</template>
