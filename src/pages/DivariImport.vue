<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { readSpreadsheetFile } from '@/utils/resultImport'
import {
  calculateDivariSeason,
  createDivariResult,
  getDivariCompetition,
  getDivariSeasons,
  type DivariCompetition,
  type DivariSeason,
} from '@/services/kiti/divari'

type ImportStatus = {
  athlete: string
  bow_type: string
  target_type: string
  result: string
  error?: string
}

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const competition = ref<DivariCompetition | null>(null)
const seasons = ref<DivariSeason[]>([])
const file = ref<File | null>(null)
const statuses = ref<ImportStatus[]>([])
const loading = ref(true)
const importing = ref(false)
const error = ref(false)

async function load() {
  loading.value = true
  error.value = false
  try {
    const id = Number(route.params.id)
    if (!Number.isInteger(id)) throw new Error('Invalid competition id')
    ;[competition.value, seasons.value] = await Promise.all([
      getDivariCompetition(id),
      getDivariSeasons(),
    ])
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

async function importFile() {
  if (!file.value || !competition.value) return
  importing.value = true
  error.value = false
  statuses.value = []
  try {
    const rows = await readSpreadsheetFile(file.value, [])
    for (const row of rows) {
      const athlete = row.athlete ?? row.name ?? ''
      const bowType = row.bow ?? row.bow_type ?? ''
      const targetType = row.target ?? row.target_type ?? ''
      const result = row.result ?? ''
      const status: ImportStatus = {
        athlete,
        bow_type: bowType,
        target_type: targetType,
        result,
      }
      if (!athlete || !bowType || !targetType || !result) {
        status.error = t('divari.import_invalid_row')
        statuses.value.push(status)
        continue
      }
      try {
        await createDivariResult({
          competition: competition.value.id,
          athlete,
          bow_type: bowType as 'recurve' | 'compound' | 'barebow',
          target_type: targetType as '40' | '60' | '80' | '122',
          result: Number(result),
        })
      } catch {
        status.error = t('error_loading')
      }
      statuses.value.push(status)
    }
    for (const season of seasons.value) {
      if (
        competition.value.date >= season.date_start &&
        competition.value.date <= season.date_end
      ) {
        await calculateDivariSeason(season.id)
      }
    }
  } catch {
    error.value = true
  } finally {
    importing.value = false
  }
}

function showResults() {
  if (competition.value) {
    void router.push({ name: 'divari-competition', params: { id: competition.value.id } })
  }
}

onMounted(load)
</script>

<template>
  <q-page class="q-pa-md" :aria-busy="loading || importing">
    <h1 class="text-h4">{{ t('divari.import') }}</h1>
    <q-banner v-if="error" class="bg-negative text-white" role="alert">
      {{ t('error_loading') }}
    </q-banner>
    <q-inner-loading :showing="loading">
      <q-spinner size="32px" :label="t('divari.loading')" />
    </q-inner-loading>
    <template v-if="!loading && !error && competition">
      <h2 class="text-h5">{{ competition.organization }}: {{ competition.date }}</h2>
      <form @submit.prevent="importFile">
        <q-file
          v-model="file"
          outlined
          :label="t('divari.import_file')"
          accept=".csv,.xls,.xlsx,.ods"
          :disable="importing"
        />
        <q-btn
          type="submit"
          color="primary"
          :label="t('submit')"
          :loading="importing"
          :disable="!file"
          class="q-mt-md"
        />
      </form>
      <q-markup-table v-if="statuses.length" flat bordered class="q-mt-md">
        <thead>
          <tr>
            <th>{{ t('athlete', 1) }}</th>
            <th>{{ t('divari.bow_type') }}</th>
            <th>{{ t('divari.target_type') }}</th>
            <th>{{ t('result.result', 1) }}</th>
            <th>{{ t('divari.import_status') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(status, index) in statuses" :key="index">
            <td>{{ status.athlete }}</td>
            <td>{{ status.bow_type }}</td>
            <td>{{ status.target_type }}</td>
            <td>{{ status.result }}</td>
            <td>{{ status.error || t('divari.imported') }}</td>
          </tr>
        </tbody>
      </q-markup-table>
      <q-btn
        v-if="statuses.length"
        outline
        :label="t('divari.show_results')"
        class="q-mt-md"
        @click="showResults"
      />
    </template>
  </q-page>
</template>
