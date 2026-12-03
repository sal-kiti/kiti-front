<template>
  <q-page padding :aria-busy="importing">
    <h1>{{ $t('athlete_import.title') }}</h1>
    <router-link class="internal-link" :to="{ name: 'info' }">{{ $t('info') }}</router-link>

    <q-banner v-if="!canImport" class="text-negative q-my-md" role="alert">
      {{ $t('athlete_import.permission_denied') }}
    </q-banner>
    <template v-else>
      <p v-if="loadingOrganizations" aria-live="polite" aria-atomic="true">
        {{ $t('athlete_import.loading') }}
      </p>
      <q-banner v-else-if="loadError" class="text-negative q-my-md" role="alert">
        {{ $t('athlete_import.load_error') }}
        <template #action><q-btn flat :label="$t('retry')" @click="loadOrganizations" /></template>
      </q-banner>
      <q-banner v-if="fileError" class="text-negative q-my-md" role="alert">
        {{ $t(fileError) }}
      </q-banner>
      <form class="import-form" @submit.prevent="importFile">
        <q-file
          v-model="file"
          outlined
          :label="$t('athlete_import.file')"
          :hint="$t('athlete_import.file_hint')"
          accept=".csv,.xls,.xlsx,.ods"
          :disable="importing"
        />
        <div>
          <q-btn
            type="submit"
            color="primary"
            :label="$t('athlete_import.submit')"
            :disable="importing || !file || loadingOrganizations || loadError"
          />
        </div>
      </form>

      <section v-if="rows.length">
        <h2 id="athlete-import-results">{{ $t('athlete_import.results') }}</h2>
        <p aria-live="polite" aria-atomic="true">
          {{ $t('athlete_import.count', { count: rows.length }) }}
          <template v-if="importing">
            — {{ $t('athlete_import.progress', { current: processed, total: rows.length }) }}
          </template>
        </p>
        <section class="table-scroll" aria-labelledby="athlete-import-results">
          <table>
            <caption class="visually-hidden">
              {{
                $t('athlete_import.results')
              }}
            </caption>
            <thead>
              <tr>
                <th scope="col">{{ $t('athlete_import.status') }}</th>
                <th scope="col">{{ $t('athlete_page.sport_id') }}</th>
                <th scope="col">{{ $t('results.first_name') }}</th>
                <th scope="col">{{ $t('results.last_name') }}</th>
                <th scope="col">{{ $t('stats.club') }}</th>
                <th scope="col">{{ $t('athlete_import.gender') }}</th>
                <th scope="col">{{ $t('athlete_import.date_of_birth') }}</th>
                <th scope="col">{{ $t('athlete_import.warnings') }}</th>
                <th scope="col">{{ $t('athlete_import.errors') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, index) in rows" :key="index">
                <td>{{ $t(`athlete_import.status_${row.status}`) }}</td>
                <td>{{ row.data.sport_id }}</td>
                <td>{{ row.data.first_name }}</td>
                <td>{{ row.data.last_name }}</td>
                <td>{{ row.data.organization }}</td>
                <td>{{ row.data.gender }}</td>
                <td>{{ row.data.date_of_birth }}</td>
                <td>
                  <ul v-if="row.warnings.length">
                    <li v-for="warning in row.warnings" :key="warning">{{ message(warning) }}</li>
                  </ul>
                </td>
                <td>
                  <ul v-if="row.errors.length">
                    <li v-for="error in row.errors" :key="error">{{ message(error) }}</li>
                  </ul>
                </td>
              </tr>
            </tbody>
          </table>
        </section>
        <q-btn
          v-if="finished"
          class="q-mt-md"
          outline
          :label="$t('athlete_import.report')"
          @click="downloadReport"
        />
      </section>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import axios from 'axios'
import * as XLSX from 'xlsx'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { createAthlete, searchResultImportAthletes, updateAthlete } from '@/services/kiti/athletes'
import { getAllOrganizations } from '@/services/kiti/info'
import type { components } from '@/services/kiti/schema'
import { useAppStore } from '@/stores/app'
import { validateAthleteRow } from '@/utils/athleteImport'
import { readSpreadsheetFile, type ResultImportRow } from '@/utils/resultImport'

type Organization = components['schemas']['Organization']
type ImportStatus = 'pending' | 'created' | 'updated' | 'failed'

interface ImportLine {
  data: ResultImportRow
  status: ImportStatus
  /** i18n keys, or server messages */
  errors: string[]
  warnings: string[]
}

const { t } = useI18n()
const app = useAppStore()
const organizations = ref<Organization[]>([])
const loadingOrganizations = ref(false)
const loadError = ref(false)
const file = ref<File | null>(null)
const fileError = ref<string | null>(null)
const rows = ref<ImportLine[]>([])
const importing = ref(false)
const finished = ref(false)
const processed = ref(0)
let generation = 0

const canImport = computed(() => app.userStatus === 'ready' && app.user.is_staff)

function message(value: string) {
  return value.startsWith('athlete_import.') ? t(value) : value
}

async function loadOrganizations() {
  loadingOrganizations.value = true
  loadError.value = false
  try {
    organizations.value = await getAllOrganizations()
  } catch {
    loadError.value = true
  } finally {
    loadingOrganizations.value = false
  }
}

function apiErrorMessages(error: unknown): string[] {
  if (
    axios.isAxiosError(error) &&
    error.response?.data &&
    typeof error.response.data === 'object'
  ) {
    const messages = Object.values(error.response.data as Record<string, unknown>).flatMap(
      (value) =>
        Array.isArray(value)
          ? value.filter((item): item is string => typeof item === 'string')
          : [],
    )
    if (messages.length) return messages
  }
  return ['athlete_import.api_error']
}

async function processLine(line: ImportLine) {
  const { payload, errors, warnings } = validateAthleteRow(line.data, organizations.value)
  line.errors = errors
  line.warnings = warnings
  if (!payload) {
    line.status = 'failed'
    return
  }
  try {
    const matches = await searchResultImportAthletes({ sport_id: payload.sport_id })
    const existing = matches.length === 1 ? matches[0]! : null
    if (existing) {
      const saved = await updateAthlete(existing.id, payload)
      line.status = 'updated'
      if (saved.first_name !== existing.first_name) {
        line.warnings.push('athlete_import.first_name_changed')
      }
      if (saved.last_name !== existing.last_name) {
        line.warnings.push('athlete_import.last_name_changed')
      }
    } else {
      await createAthlete(payload)
      line.status = 'created'
    }
  } catch (error) {
    line.errors.push(...apiErrorMessages(error))
    line.status = 'failed'
  }
}

function processLines(lines: ImportLine[], request: number) {
  return lines.reduce(
    (previous, line) =>
      previous.then(async () => {
        if (request !== generation) return
        await processLine(line)
        if (request === generation) processed.value++
      }),
    Promise.resolve(),
  )
}

async function importFile() {
  if (!file.value) return
  const request = ++generation
  fileError.value = null
  finished.value = false
  processed.value = 0
  rows.value = []
  importing.value = true
  try {
    const data = await readSpreadsheetFile(file.value, [])
    if (data.length === 0) {
      fileError.value = 'athlete_import.no_rows'
      return
    }
    rows.value = data.map((item) => ({
      data: item,
      status: 'pending',
      errors: [],
      warnings: [],
    }))
    await processLines(rows.value, request)
    if (request !== generation) return
    finished.value = true
  } catch {
    fileError.value = 'athlete_import.file_read_error'
  } finally {
    if (request === generation) importing.value = false
  }
}

function downloadReport() {
  const sheet = XLSX.utils.json_to_sheet(
    rows.value.map((row) => ({
      ...row.data,
      status: t(`athlete_import.status_${row.status}`),
      warning: row.warnings.map(message).join('; '),
      error: row.errors.map(message).join('; '),
    })),
  )
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, 'debug')
  XLSX.writeFile(workbook, 'debug.xlsx')
}

onMounted(() => {
  if (canImport.value) void loadOrganizations()
})
onBeforeUnmount(() => generation++)
</script>

<style scoped lang="scss">
.import-form {
  display: grid;
  gap: 1rem;
  max-width: 32rem;
  margin: 1rem 0;
}
.table-scroll {
  max-width: 100%;
  overflow-x: auto;
}
table {
  border-collapse: collapse;
  width: 100%;
  min-width: 56rem;
}
th,
td {
  text-align: left;
  padding: 0.4rem 0.6rem;
  border-bottom: 1px solid currentColor;
}
</style>
