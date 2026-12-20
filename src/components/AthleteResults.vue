<template>
  <section :aria-busy="loading">
    <p v-if="loading" aria-live="polite" aria-atomic="true">
      {{ $t('athlete_page.loading_results') }}
    </p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t('athlete_page.results_error') }}
      <template #action><q-btn flat :label="$t('retry')" @click="load" /></template>
    </q-banner>
    <p v-else-if="results.length === 0" aria-live="polite" aria-atomic="true">
      {{ $t('athlete_page.no_results') }}
    </p>
    <template v-else>
      <div class="row q-col-gutter-md">
        <section class="col-12 col-xl-6" aria-labelledby="athlete-best-heading">
          <h2 id="athlete-best-heading">{{ $t('athlete_page.personal_bests') }}</h2>
          <div class="athlete-table">
            <table>
              <thead>
                <tr>
                  <th
                    v-for="column in bestColumns"
                    :key="column.key"
                    scope="col"
                    :aria-sort="
                      bestKey === column.key
                        ? bestDescending
                          ? 'descending'
                          : 'ascending'
                        : undefined
                    "
                  >
                    <button type="button" class="sort-button" @click="sortBest(column.key)">
                      {{ $t(column.label) }}
                      <span aria-hidden="true">{{
                        bestKey === column.key ? (bestDescending ? '▼' : '▲') : '↕'
                      }}</span>
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in bests" :key="item.id" class="clickable-row">
                  <td>
                    <router-link
                      class="athlete-link row-link"
                      :to="{ name: 'competition-details', params: { id: item.competition.id } }"
                    >
                      {{ item.competition.type_info.name }}
                    </router-link>
                  </td>
                  <td>{{ item.category }}</td>
                  <td>{{ formatAthleteResult(item) }}</td>
                  <td>{{ item.competition.date_start }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        <section
          v-if="records.length"
          class="col-12 col-xl-6"
          aria-labelledby="athlete-rec-heading"
        >
          <h2 id="athlete-rec-heading">{{ $t('record', 2) }}</h2>
          <div class="athlete-table">
            <table>
              <thead>
                <tr>
                  <th
                    v-for="column in recordColumns"
                    :key="column.key"
                    scope="col"
                    :aria-sort="
                      recordKey === column.key
                        ? recordDescending
                          ? 'descending'
                          : 'ascending'
                        : undefined
                    "
                  >
                    <button type="button" class="sort-button" @click="sortRecord(column.key)">
                      {{ $t(column.label, 1) }}
                      <span aria-hidden="true">{{
                        recordKey === column.key ? (recordDescending ? '▼' : '▲') : '↕'
                      }}</span>
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="record in records" :key="record.key" class="clickable-row">
                  <td>{{ record.level }}</td>
                  <td>
                    <router-link
                      class="athlete-link row-link"
                      :to="{ name: 'competition-details', params: { id: record.competitionId } }"
                    >
                      {{ record.type }}
                    </router-link>
                  </td>
                  <td>{{ record.category }}</td>
                  <td>{{ record.result }}</td>
                  <td>{{ record.date }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <section aria-labelledby="athlete-results-heading">
        <h2 id="athlete-results-heading">{{ $t('results.title') }}</h2>
        <div class="athlete-table">
          <table>
            <thead>
              <tr>
                <th
                  v-for="column in resultColumns"
                  :key="column.key"
                  :class="column.class"
                  scope="col"
                  :aria-sort="
                    resultKey === column.key
                      ? resultDescending
                        ? 'descending'
                        : 'ascending'
                      : undefined
                  "
                >
                  <button type="button" class="sort-button" @click="sortResult(column.key)">
                    {{ $t(column.label, 1) }}
                    <span aria-hidden="true">{{
                      resultKey === column.key ? (resultDescending ? '▼' : '▲') : '↕'
                    }}</span>
                  </button>
                </th>
                <th scope="col" class="gt-sm">{{ $t('results.info') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in sorted" :key="item.id" class="clickable-row">
                <td>{{ item.competition.date_start }}</td>
                <td>
                  <router-link
                    class="athlete-link row-link"
                    :to="{ name: 'competition-details', params: { id: item.competition.id } }"
                  >
                    {{ item.competition.name }}
                  </router-link>
                </td>
                <td class="type-name">{{ item.competition.type_info.name }}</td>
                <td class="type-abbreviation">{{ item.competition.type_info.abbreviation }}</td>
                <td class="gt-sm">{{ item.competition.level_info.abbreviation }}</td>
                <td>{{ item.category }}</td>
                <td class="gt-xs">{{ item.position }}</td>
                <td>{{ formatAthleteResult(item) }}</td>
                <td class="gt-sm">
                  {{ item.info }} {{ formatRecordLevels(item) }}
                  <span v-if="item.approved === false">({{ $t('results.unconfirmed') }})</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { getAthleteResults, type AthleteResult } from '@/services/kiti/athletes'
import { activeRecords, formatAthleteResult, personalBests } from '@/utils/athletes'
import { formatRecordLevels, numericSortValue } from '@/utils/results'
import { useTableSort } from '@/composables/useTableSort'

const props = defineProps<{ athleteId: number }>()
const { locale } = useI18n()
const results = ref<AthleteResult[]>([])
const loading = ref(false)
const error = ref(false)
let generation = 0

const bestColumns = [
  { key: 'type', label: 'competition.type' },
  { key: 'category', label: 'stats.category' },
  { key: 'result', label: 'stats.result' },
  { key: 'date', label: 'date' },
] as const
const recordColumns = [{ key: 'level', label: 'record' }, ...bestColumns] as const
const resultColumns = [
  { key: 'date', label: 'date', class: '' },
  { key: 'name', label: 'competition.title', class: '' },
  { key: 'typeName', label: 'competition.type', class: 'type-name' },
  { key: 'typeAbbreviation', label: 'competition.type', class: 'type-abbreviation' },
  { key: 'level', label: 'competition.level', class: 'gt-sm' },
  { key: 'category', label: 'stats.category', class: '' },
  { key: 'position', label: 'results.position', class: 'gt-xs' },
  { key: 'result', label: 'stats.result', class: '' },
] as const
const {
  key: bestKey,
  descending: bestDescending,
  sorted: bests,
  toggle: sortBest,
} = useTableSort(
  computed(() => personalBests(results.value)),
  {
    type: (item) => item.competition.type_info.name,
    category: (item) => item.category,
    result: (item) => numericSortValue(item.result),
    date: (item) => item.competition.date_start,
  },
  'type',
  false,
  locale,
)
const {
  key: recordKey,
  descending: recordDescending,
  sorted: records,
  toggle: sortRecord,
} = useTableSort(
  computed(() => activeRecords(results.value)),
  {
    level: (item) => item.level,
    defaultType: (item) => item.typeAbbreviation,
    type: (item) => item.type,
    category: (item) => item.category,
    result: (item) => item.numericResult,
    date: (item) => item.date,
  },
  'defaultType',
  false,
  locale,
)
const {
  key: resultKey,
  descending: resultDescending,
  sorted,
  toggle: sortResult,
} = useTableSort(
  results,
  {
    date: (item) => item.competition.date_start,
    name: (item) => item.competition.name,
    typeName: (item) => item.competition.type_info.name,
    typeAbbreviation: (item) => item.competition.type_info.abbreviation,
    level: (item) => item.competition.level_info.abbreviation,
    category: (item) => item.category,
    position: (item) => item.position,
    result: (item) => numericSortValue(item.result),
  },
  'date',
  true,
  locale,
)

async function load() {
  const request = ++generation
  loading.value = true
  error.value = false
  try {
    const data = await getAthleteResults(props.athleteId)
    if (request === generation) results.value = data
  } catch {
    if (request !== generation) return
    results.value = []
    error.value = true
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
.athlete-table {
  overflow-x: auto;
}
table {
  border-collapse: collapse;
  width: 100%;
}
th,
td {
  padding: 0.5rem;
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid currentColor;
}
.athlete-link {
  color: inherit;
}
.type-name {
  display: none;
}
@media (min-width: 768px) {
  .type-name {
    display: table-cell;
  }
  .type-abbreviation {
    display: none;
  }
}
</style>
