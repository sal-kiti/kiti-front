<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { readSpreadsheetFile } from '@/utils/resultImport'
import { saveErrorMessages } from '@/utils/apiErrors'
import {
  DIVARI_MAX_RESULT,
  findExistingResult,
  parseDivariRow,
  seasonsContaining,
} from '@/utils/divariImport'
import {
  calculateDivariSeason,
  createDivariResult,
  getDivariCompetition,
  getDivariResults,
  getDivariSeasons,
  updateDivariResult,
  type DivariCompetition,
  type DivariResult,
  type DivariResultInput,
  type DivariSeason,
} from '@/services/kiti/divari'

type ImportState = 'imported' | 'updated' | 'failed'
type CalculationState = 'idle' | 'running' | 'done' | 'failed' | 'no_season'

type ImportStatus = {
  athlete: string
  bow: string
  target: string
  result: string
  state: ImportState
  messages: string[]
}

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const competition = ref<DivariCompetition | null>(null)
const seasons = ref<DivariSeason[]>([])
const existingResults = ref<DivariResult[]>([])
const file = ref<File | null>(null)
const statuses = ref<ImportStatus[]>([])
const loading = ref(true)
const loadError = ref(false)
const importing = ref(false)
const importError = ref('')
const finished = ref(false)
const calculation = ref<CalculationState>('idle')

const savedCount = computed(() => statuses.value.filter((item) => item.state !== 'failed').length)
const busy = computed(() => loading.value || importing.value || calculation.value === 'running')

async function load() {
  loading.value = true
  loadError.value = false
  try {
    const id = Number(route.params.id)
    if (!Number.isInteger(id)) {
      throw new TypeError('Invalid competition id')
    }
    const [loadedCompetition, loadedSeasons, loadedResults] = await Promise.all([
      getDivariCompetition(id),
      getDivariSeasons(),
      getDivariResults(id),
    ])
    competition.value = loadedCompetition
    seasons.value = loadedSeasons
    existingResults.value = loadedResults
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

async function saveRow(payload: DivariResultInput): Promise<ImportState> {
  const existing = findExistingResult(existingResults.value, payload)
  if (existing) {
    await updateDivariResult(existing.id, payload)
    return 'updated'
  }
  await createDivariResult(payload)
  return 'imported'
}

async function recalculate() {
  if (!competition.value) return
  const matching = seasonsContaining(seasons.value, competition.value.date)
  if (matching.length === 0) {
    calculation.value = 'no_season'
    return
  }
  calculation.value = 'running'
  try {
    for (const season of matching) await calculateDivariSeason(season.id)
    calculation.value = 'done'
  } catch {
    calculation.value = 'failed'
  }
}

async function importFile() {
  const current = competition.value
  if (!file.value || !current) return
  importing.value = true
  importError.value = ''
  finished.value = false
  calculation.value = 'idle'
  statuses.value = []
  try {
    const rows = await readSpreadsheetFile(file.value, [])
    if (rows.length === 0) {
      importError.value = t('divari.import_empty')
      return
    }
    for (const row of rows) {
      const parsed = parseDivariRow(row, current.id)
      const status: ImportStatus = {
        athlete: parsed.athlete,
        bow: parsed.bow,
        target: parsed.target,
        result: parsed.result,
        state: 'failed',
        messages: parsed.errors.map((key) => t(key, { max: DIVARI_MAX_RESULT })),
      }
      if (parsed.payload) {
        try {
          status.state = await saveRow(parsed.payload)
        } catch (error) {
          status.messages = saveErrorMessages(
            error,
            t('divari.import_denied'),
            t('divari.import_error.save_failed'),
          )
        }
      }
      statuses.value.push(status)
    }
    finished.value = true
    if (savedCount.value > 0) {
      existingResults.value = await getDivariResults(current.id).catch(() => existingResults.value)
      await recalculate()
    }
  } catch {
    importError.value = t('divari.import_read_error')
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
  <q-page class="q-pa-md" :aria-busy="busy">
    <h1 class="text-h4">{{ t('divari.import') }}</h1>
    <q-banner v-if="loadError" class="bg-negative text-white" role="alert">
      {{ t('error_loading') }}
      <template #action>
        <q-btn flat :label="t('retry')" @click="load" />
      </template>
    </q-banner>
    <q-inner-loading :showing="loading">
      <q-spinner size="32px" :label="t('divari.loading')" />
    </q-inner-loading>
    <template v-if="!loading && !loadError && competition">
      <h2 class="text-h5">{{ competition.organization }}: {{ competition.date }}</h2>
      <p>{{ t('divari.import_instructions') }}</p>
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
          :label="t('divari.import_submit')"
          :loading="importing"
          :disable="!file || calculation === 'running'"
          class="q-mt-md"
        />
      </form>

      <q-banner v-if="importError" class="bg-negative text-white q-mt-md" role="alert">
        {{ importError }}
      </q-banner>

      <output class="block q-mt-md" aria-live="polite">
        <p v-if="finished">
          {{ t('divari.import_summary', { saved: savedCount, total: statuses.length }) }}
        </p>
        <p v-if="calculation === 'running'">{{ t('divari.calculating') }}</p>
        <p v-else-if="calculation === 'done'">{{ t('divari.calculated') }}</p>
        <p v-else-if="calculation === 'no_season'">{{ t('divari.calculation_no_season') }}</p>
      </output>
      <q-banner v-if="calculation === 'failed'" class="bg-negative text-white" role="alert">
        {{ t('divari.calculation_failed') }}
        <template #action>
          <q-btn flat :label="t('divari.calculation_retry')" @click="recalculate" />
        </template>
      </q-banner>

      <div v-if="statuses.length" class="results-table q-mt-md">
        <table>
          <thead>
            <tr>
              <th scope="col">{{ t('athlete', 1) }}</th>
              <th scope="col">{{ t('divari.bow_type') }}</th>
              <th scope="col">{{ t('divari.target_type') }}</th>
              <th scope="col">{{ t('divari.result') }}</th>
              <th scope="col">{{ t('divari.import_status') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(status, index) in statuses" :key="index">
              <td>{{ status.athlete }}</td>
              <td>{{ status.bow }}</td>
              <td>{{ status.target }}</td>
              <td>{{ status.result }}</td>
              <td>
                <span :class="{ 'text-negative text-weight-bold': status.state === 'failed' }">
                  {{ t(`divari.import_state.${status.state}`) }}
                </span>
                <ul v-if="status.messages.length" class="q-my-none q-pl-md">
                  <li v-for="message in status.messages" :key="message">{{ message }}</li>
                </ul>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <q-btn
        v-if="finished"
        outline
        :label="t('divari.show_results')"
        class="q-mt-md"
        @click="showResults"
      />
    </template>
  </q-page>
</template>
