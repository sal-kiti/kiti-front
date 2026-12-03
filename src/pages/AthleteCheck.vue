<template>
  <q-page padding :aria-busy="running">
    <h1>{{ $t('tools.athlete_check') }}</h1>
    <router-link class="internal-link" :to="{ name: 'info' }">{{ $t('info') }}</router-link>

    <form class="check-form" @submit.prevent="run">
      <q-input
        v-model="sportIdText"
        type="textarea"
        outlined
        autogrow
        :label="$t('tools.sport_id_list')"
        :disable="running"
      />
      <q-input
        v-model="date"
        type="date"
        outlined
        stack-label
        :label="$t('tools.licence_date')"
        :disable="running"
      />
      <div>
        <q-btn
          type="submit"
          color="primary"
          :label="$t('tools.check')"
          :loading="running"
          :disable="running"
        />
      </div>
    </form>

    <q-banner v-if="failed" class="text-negative q-my-md" role="alert">
      {{ $t('tools.check_failed') }}
    </q-banner>
    <template v-if="rows.length > 0">
      <p aria-live="polite" aria-atomic="true">{{ $t('tools.count', { count: rows.length }) }}</p>
      <section class="table-scroll" :aria-label="$t('tools.athlete_check')">
        <table>
          <caption class="visually-hidden">
            {{
              $t('tools.athlete_check')
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">{{ $t('tools.status') }}</th>
              <th scope="col">{{ $t('athlete_page.sport_id') }}</th>
              <th scope="col">{{ $t('results.first_name') }}</th>
              <th scope="col">{{ $t('results.last_name') }}</th>
              <th scope="col">{{ $t('stats.club') }}</th>
              <th scope="col">{{ $t('tools.licence') }}</th>
              <th scope="col">{{ $t('tools.warning') }}</th>
              <th scope="col">{{ $t('tools.error') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, index) in rows" :key="index">
              <td>{{ $t(`tools.status_${row.status}`) }}</td>
              <td>{{ row.sportId }}</td>
              <td>{{ row.firstName }}</td>
              <td>{{ row.lastName }}</td>
              <td>{{ row.organization }}</td>
              <td>{{ row.licence }}</td>
              <td>{{ row.warning ? $t(row.warning) : '' }}</td>
              <td>{{ row.error ? $t(row.error) : '' }}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <q-btn
        class="q-mt-md"
        outline
        :label="$t('tools.download_excel')"
        :disable="running"
        @click="downloadExcel"
      />
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import * as XLSX from 'xlsx'
import { searchResultImportAthletes } from '@/services/kiti/athletes'
import {
  applyAthleteMatches,
  newCheckRow,
  parseSportIds,
  type AthleteCheckRow,
} from '@/utils/athleteCheck'

const { t } = useI18n()
const sportIdText = ref('')
const date = ref('')
const rows = ref<AthleteCheckRow[]>([])
const running = ref(false)
const failed = ref(false)
let generation = 0

async function run() {
  const request = ++generation
  const checkDate = date.value || null
  rows.value = parseSportIds(sportIdText.value).map(newCheckRow)
  failed.value = false
  running.value = true
  try {
    for (let i = 0; i < rows.value.length; i++) {
      if (request !== generation) return
      rows.value[i] = { ...rows.value[i]!, status: 'checking' }
      try {
        const matches = await searchResultImportAthletes({ sport_id: rows.value[i]!.sportId })
        if (request !== generation) return
        rows.value[i] = applyAthleteMatches(rows.value[i]!, matches, checkDate)
      } catch {
        if (request !== generation) return
        rows.value[i] = { ...rows.value[i]!, status: 'error', error: 'tools.check_row_failed' }
        failed.value = true
      }
    }
  } finally {
    if (request === generation) running.value = false
  }
}

function downloadExcel() {
  const sheet = XLSX.utils.json_to_sheet(
    rows.value.map((row) => ({
      status: t(`tools.status_${row.status}`),
      sport_id: row.sportId,
      first_name: row.firstName,
      last_name: row.lastName,
      organization: row.organization,
      licence: row.licence,
      warning: row.warning ? t(row.warning) : '',
      error: row.error ? t(row.error) : '',
    })),
  )
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, 'info')
  XLSX.writeFile(workbook, 'athlete_check.xlsx')
}

onBeforeUnmount(() => generation++)
</script>

<style scoped lang="scss">
.check-form {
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
  min-width: 48rem;
}
th,
td {
  text-align: left;
  padding: 0.4rem 0.6rem;
  border-bottom: 1px solid currentColor;
}
</style>
