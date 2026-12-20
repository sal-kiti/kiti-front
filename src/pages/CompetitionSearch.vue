<template>
  <q-page padding :aria-busy="loading">
    <h1>{{ $t('competition.title', 2) }}</h1>
    <q-banner v-if="unsupported" class="text-negative q-mb-md" role="alert">
      {{ $t('competition.unsupported_query') }}
    </q-banner>
    <q-banner v-if="navigationError" class="text-negative q-mb-md" role="alert">
      {{ $t('error_loading') }}
    </q-banner>
    <p v-if="levelsLoading" aria-live="polite" aria-atomic="true">
      {{ $t('competition.loading_levels') }}
    </p>
    <q-banner v-else-if="levelsError" class="text-negative q-mb-md" role="alert">
      {{ $t('competition.levels_error') }}
      <template #action><q-btn flat :label="$t('retry')" @click="loadLevels" /></template>
    </q-banner>
    <p v-else-if="levels.length === 0" aria-live="polite" aria-atomic="true">
      {{ $t('competition.levels_empty') }}
    </p>
    <p v-if="sportsLoading" aria-live="polite" aria-atomic="true">
      {{ $t('competition.loading_sports') }}
    </p>
    <q-banner v-else-if="sportsError" class="text-negative q-mb-md" role="alert">
      {{ $t('competition.sports_error') }}
      <template #action><q-btn flat :label="$t('retry')" @click="loadSports" /></template>
    </q-banner>
    <p v-else-if="sports.length === 0" aria-live="polite" aria-atomic="true">
      {{ $t('competition.sports_empty') }}
    </p>
    <p v-if="typesLoading" aria-live="polite" aria-atomic="true">
      {{ $t('competition.loading_types') }}
    </p>
    <q-banner v-else-if="typesError" class="text-negative q-mb-md" role="alert">
      {{ $t('competition.types_error') }}
      <template #action><q-btn flat :label="$t('retry')" @click="loadTypes" /></template>
    </q-banner>
    <p v-else-if="showTypes && types.length === 0" aria-live="polite" aria-atomic="true">
      {{ $t('competition.types_empty') }}
    </p>
    <form class="search-form" @submit.prevent="submitSearch">
      <fieldset v-if="!sportChosenAutomatically" class="native-fieldset sport-selection">
        <legend class="visually-hidden">{{ $t('competition.sport') }}</legend>
        <q-btn
          type="button"
          :outline="selectedSport !== ''"
          :unelevated="selectedSport === ''"
          :color="selectedSport === '' ? 'primary' : undefined"
          :aria-pressed="selectedSport === ''"
          :label="$t('competition.all_sports')"
          :disable="sportsLoading || sportsError"
          @click="changeSport('')"
        />
        <q-btn
          v-for="sport in sportOptions"
          :key="sport.id"
          type="button"
          :outline="selectedSport !== String(sport.id)"
          :unelevated="selectedSport === String(sport.id)"
          :color="selectedSport === String(sport.id) ? 'primary' : undefined"
          :aria-pressed="selectedSport === String(sport.id)"
          :label="sport.name"
          :disable="sportsLoading || sportsError"
          @click="changeSport(String(sport.id))"
        />
      </fieldset>
      <div>
        <label for="competition-levels">{{ $t('competition.level') }}</label>
        <select
          id="competition-levels"
          v-model="selectedLevels"
          class="filter-select multi-select"
          multiple
          size="10"
          :disabled="levelsLoading || levelsError"
          aria-describedby="competition-levels-help"
        >
          <option v-for="level in levelOptions" :key="level.id" :value="String(level.id)">
            {{ level.name }}
          </option>
        </select>
        <div id="competition-levels-help">{{ $t('competition.levels_help') }}</div>
      </div>
      <div v-if="showTypes">
        <label for="competition-types">{{ $t('competition.type') }}</label>
        <select
          id="competition-types"
          v-model="selectedTypes"
          class="filter-select multi-select"
          multiple
          size="10"
          :disabled="typesLoading || typesError"
          aria-describedby="competition-types-help"
        >
          <option v-for="type in typeOptions" :key="type.id" :value="String(type.id)">
            {{ type.name }}
          </option>
        </select>
        <div id="competition-types-help">{{ $t('competition.levels_help') }}</div>
      </div>
      <fieldset class="native-fieldset date-selection">
        <legend id="competition-date-heading" class="filter-heading">{{ $t('date') }}</legend>
        <q-input
          v-model="start"
          type="date"
          :label="$t('competition.date_start')"
          stack-label
          outlined
        />
        <q-input
          v-model="end"
          type="date"
          :label="$t('competition.date_end')"
          stack-label
          outlined
        />
        <q-btn
          type="button"
          outline
          :label="$t('competition.current_year')"
          @click="setCurrentYear"
        />
      </fieldset>
      <fieldset class="native-fieldset keyword-selection">
        <legend id="competition-other-heading" class="filter-heading">
          {{ $t('competition.other_filters') }}
        </legend>
        <q-input v-model="search" :label="$t('competition.keywords')" outlined />
        <q-checkbox v-model="future" :label="$t('competition.include_future')" />
      </fieldset>
      <div class="search-actions">
        <q-btn
          type="submit"
          color="primary"
          :label="$t('search')"
          :disable="
            levelsLoading ||
            levelsError ||
            sportsLoading ||
            sportsError ||
            typesLoading ||
            typesError
          "
        />
        <q-btn type="button" outline :label="$t('competition.reset')" @click="resetFilters" />
      </div>
    </form>
    <p v-if="!searched" aria-live="polite" aria-atomic="true">
      {{ $t('competition.search_prompt') }}
    </p>
    <p v-else-if="loading" aria-live="polite" aria-atomic="true">{{ $t('competition.loading') }}</p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t('error_loading') }}
      <template #action><q-btn flat :label="$t('retry')" @click="loadPage" /></template>
    </q-banner>
    <p v-else-if="competitions.length === 0" aria-live="polite" aria-atomic="true">
      {{ $t('competition.empty') }}
    </p>
    <q-table
      v-else
      flat
      class="hide-side-borders competition-results"
      :rows="competitions"
      :columns="columns"
      row-key="id"
      :pagination="{ rowsPerPage: 0 }"
      hide-bottom
      @row-click="onRowClick"
    >
      <template #body-cell-date="data">
        <td class="gt-xs align-top wrap-text">
          <EventDateRange :start="data.row.date_start" :end="data.row.date_end" />
        </td>
      </template>
      <template #body-cell-type="data">
        <td class="align-top wrap-text competition-result">
          <div class="lt-sm competition-result-date">
            <span class="visually-hidden">{{ $t('date') }}: </span>
            <EventDateRange :start="data.row.date_start" :end="data.row.date_end" />
          </div>
          <router-link
            class="competition-link"
            :to="{ name: 'competition-details', params: { id: data.row.id } }"
            @click.stop
          >
            {{ data.row.name }}
          </router-link>
          <div>{{ data.row.type_info.name }}</div>
          <div v-if="data.row.event_info">{{ data.row.event_info.name }}</div>
          <div class="lt-sm">{{ $t('competition.level') }}: {{ data.row.level_info.name }}</div>
          <div v-if="data.row.organization_info" class="lt-md">
            {{ $t('organizer') }}: {{ data.row.organization_info.name }}
          </div>
        </td>
      </template>
    </q-table>
    <div v-if="searched && count > pageSize" class="row q-gutter-sm q-mb-md">
      <q-btn
        flat
        :label="$t('competition.previous')"
        :disable="loading || page === 1"
        @click="changePage(-1)"
      />
      <span class="self-center" aria-live="polite" aria-atomic="true">{{
        $t('competition.page', { page, total: Math.ceil(count / pageSize) })
      }}</span>
      <q-btn
        flat
        :label="$t('competition.next')"
        :disable="loading || page * pageSize >= count"
        @click="changePage(1)"
      />
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { QTableColumn } from 'quasar'
import EventDateRange from '@/components/EventDateRange.vue'
import { useSingleSport } from '@/composables/useSingleSport'
import { useRowLink } from '@/composables/useRowLink'
import {
  getCompetitionLevels,
  getCompetitionTypes,
  getCompetitions,
  getSports,
} from '@/services/kiti/competitions'

const route = useRoute()
const router = useRouter()
const { openRowLink } = useRowLink()
const { t, locale } = useI18n()
const pageSize = 25
const search = ref('')
const start = ref('')
const end = ref('')
const future = ref(false)
const selectedLevels = ref<string[]>([])
const selectedSport = ref('')
const selectedTypes = ref<string[]>([])
const levels = ref<Awaited<ReturnType<typeof getCompetitionLevels>>>([])
const sports = ref<Awaited<ReturnType<typeof getSports>>>([])
const types = ref<Awaited<ReturnType<typeof getCompetitionTypes>>>([])
const levelsLoading = ref(false)
const levelsError = ref(false)
const sportsLoading = ref(false)
const sportsError = ref(false)
const typesLoading = ref(false)
const typesError = ref(false)
// With one sport, "All sports" and that sport are the same, so the sport choice is hidden.
const singleSport = useSingleSport(
  sports,
  () => selectedSport.value === '',
  (sport) => changeSport(String(sport.id)),
)
const sportChosenAutomatically = computed(
  () => singleSport.value !== null && selectedSport.value === String(singleSport.value.id),
)
const showTypes = computed(() => !!selectedSport.value || selectedTypes.value.length > 0)
const sportOptions = computed(() => [
  ...sports.value,
  ...(selectedSport.value && !sports.value.some((sport) => String(sport.id) === selectedSport.value)
    ? [
        {
          id: Number(selectedSport.value),
          name: `${t('competition.sport')} (${selectedSport.value})`,
        },
      ]
    : []),
])
const typeOptions = computed(() => [
  ...types.value,
  ...selectedTypes.value
    .filter((id) => !types.value.some((type) => String(type.id) === id))
    .map((id) => ({ id: Number(id), name: `${t('competition.type')} (${id})` })),
])
const levelOptions = computed(() => [
  ...levels.value,
  ...selectedLevels.value
    .filter((id) => !levels.value.some((level) => String(level.id) === id))
    .map((id) => ({ id: Number(id), name: `${t('competition.level')} (${id})` })),
])
const searched = ref(false)
const unsupported = ref(false)
const navigationError = ref(false)
const loading = ref(false)
const error = ref(false)
const page = ref(1)
const count = ref(0)
const competitions = ref<Awaited<ReturnType<typeof getCompetitions>>['results']>([])
type Competition = Awaited<ReturnType<typeof getCompetitions>>['results'][number]
const columns = computed<QTableColumn[]>(() => [
  { name: 'date', label: t('date'), field: 'date_start', align: 'left', headerClasses: 'gt-xs' },
  {
    name: 'type',
    label: t('competition.type'),
    field: (row: Competition) => row.type_info.name,
    align: 'left',
  },
  {
    name: 'level',
    label: t('competition.level'),
    field: (row: Competition) => row.level_info.name,
    align: 'left',
    classes: 'gt-xs align-top wrap-text',
    headerClasses: 'gt-xs',
  },
  {
    name: 'organization',
    label: t('organizer'),
    field: (row: Competition) => row.organization_info?.name ?? '',
    align: 'left',
    classes: 'gt-sm align-top wrap-text',
    headerClasses: 'gt-sm',
  },
])
let latestRequest = 0
let latestLevelsRequest = 0
let latestSportsRequest = 0
let latestTypesRequest = 0

function parseIds(value: string | null | (string | null)[] | undefined): string[] | null {
  if (value === undefined) return []
  const values = (Array.isArray(value) ? value : [value]).flatMap(
    (part) => part?.split(',') ?? [''],
  )
  if (values.some((id) => !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)))) return null
  return [...new Set(values)]
}

async function loadLevels() {
  const request = ++latestLevelsRequest
  levelsLoading.value = true
  levelsError.value = false
  try {
    const result = await getCompetitionLevels()
    if (request === latestLevelsRequest) levels.value = result
  } catch {
    if (request === latestLevelsRequest) levelsError.value = true
  } finally {
    if (request === latestLevelsRequest) levelsLoading.value = false
  }
}

async function loadSports() {
  const request = ++latestSportsRequest
  sportsLoading.value = true
  sportsError.value = false
  try {
    const result = await getSports()
    if (request === latestSportsRequest) sports.value = result
  } catch {
    if (request === latestSportsRequest) sportsError.value = true
  } finally {
    if (request === latestSportsRequest) sportsLoading.value = false
  }
}

async function loadTypes() {
  const request = ++latestTypesRequest
  typesLoading.value = true
  typesError.value = false
  try {
    const result = await getCompetitionTypes(
      selectedSport.value ? Number(selectedSport.value) : undefined,
    )
    if (request === latestTypesRequest) types.value = result
  } catch {
    if (request === latestTypesRequest) typesError.value = true
  } finally {
    if (request === latestTypesRequest) typesLoading.value = false
  }
}

onMounted(() => {
  void loadLevels()
  void loadSports()
})

function changeSport(sport: string) {
  if (selectedSport.value === sport) return
  selectedSport.value = sport
  selectedTypes.value = []
  types.value = []
  typesError.value = false
  latestTypesRequest++
  typesLoading.value = false
  if (selectedSport.value) void loadTypes()
}

function setCurrentYear() {
  const year = new Date().getFullYear()
  start.value = `${year}-01-01`
  end.value = `${year}-12-31`
}

function resetFilters() {
  search.value = ''
  start.value = ''
  end.value = ''
  selectedLevels.value = []
  selectedTypes.value = []
}

async function loadPage() {
  const request = ++latestRequest
  const query = route.query
  const queryLevels = parseIds(query.level)
  const querySports = parseIds(query.sport)
  const queryTypes = parseIds(query.type)
  loading.value = true
  error.value = false
  try {
    const result = await getCompetitions({
      limit: pageSize,
      page: page.value,
      ...(typeof query.search === 'string' && query.search ? { search: query.search } : {}),
      ...(typeof query.start === 'string' && query.start ? { start: query.start } : {}),
      ...(typeof query.end === 'string' && query.end ? { end: query.end } : {}),
      ...(queryLevels?.length ? { level: queryLevels.map(Number) } : {}),
      ...(querySports?.length ? { sport: querySports.map(Number) } : {}),
      ...(queryTypes?.length ? { type: queryTypes.map(Number) } : {}),
      ...(query.future ? {} : { until: new Date().toISOString().slice(0, 10) }),
    })
    if (request !== latestRequest) return
    competitions.value = result.results
    count.value = result.count
  } catch {
    if (request !== latestRequest) return
    competitions.value = []
    error.value = true
  } finally {
    if (request === latestRequest) loading.value = false
  }
}

async function submitSearch() {
  navigationError.value = false
  const query = {
    ...(search.value ? { search: search.value } : {}),
    ...(start.value ? { start: start.value } : {}),
    ...(end.value ? { end: end.value } : {}),
    ...(future.value ? { future: '1' } : {}),
    ...(selectedLevels.value.length ? { level: selectedLevels.value.join(',') } : {}),
    ...(selectedSport.value ? { sport: selectedSport.value } : {}),
    ...(selectedTypes.value.length ? { type: selectedTypes.value.join(',') } : {}),
    load: '1',
  }
  if (
    !unsupported.value &&
    Boolean(route.query.load) &&
    search.value === (route.query.search ?? '') &&
    start.value === (route.query.start ?? '') &&
    end.value === (route.query.end ?? '') &&
    selectedLevels.value.join(',') === (parseIds(route.query.level) ?? []).join(',') &&
    selectedSport.value === (parseIds(route.query.sport) ?? []).join(',') &&
    selectedTypes.value.join(',') === (parseIds(route.query.type) ?? []).join(',') &&
    future.value === Boolean(route.query.future)
  ) {
    page.value = 1
    void loadPage()
  } else {
    try {
      await router.push({ name: 'competition-search', query })
    } catch {
      navigationError.value = true
    }
  }
}

function changePage(direction: -1 | 1) {
  page.value += direction
  void loadPage()
}

function onRowClick(event: Event, row: Competition) {
  openRowLink(event, { name: 'competition-details', params: { id: row.id } })
}

watch(
  () => route.query,
  (query) => {
    latestRequest++
    search.value = typeof query.search === 'string' ? query.search : ''
    start.value = typeof query.start === 'string' ? query.start : ''
    end.value = typeof query.end === 'string' ? query.end : ''
    future.value = Boolean(query.future)
    const parsedLevels = parseIds(query.level)
    const parsedSports = parseIds(query.sport)
    const parsedTypes = parseIds(query.type)
    selectedLevels.value = parsedLevels ?? []
    selectedSport.value = parsedSports?.length === 1 ? parsedSports[0]! : ''
    selectedTypes.value = parsedTypes ?? []
    unsupported.value =
      parsedLevels === null ||
      parsedSports === null ||
      parsedSports.length > 1 ||
      parsedTypes === null
    latestTypesRequest++
    types.value = []
    typesLoading.value = false
    typesError.value = false
    if (showTypes.value) void loadTypes()
    searched.value = Boolean(query.load) && !unsupported.value
    page.value = 1
    count.value = 0
    competitions.value = []
    error.value = false
    loading.value = false
    if (searched.value) void loadPage()
  },
  { immediate: true, flush: 'sync' },
)
watch(
  locale,
  () => {
    void loadLevels()
    void loadSports()
    if (showTypes.value) void loadTypes()
    if (searched.value) void loadPage()
  },
  { flush: 'sync' },
)
onUnmounted(() => {
  latestRequest++
  latestLevelsRequest++
  latestSportsRequest++
  latestTypesRequest++
})
</script>

<style scoped>
.search-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  align-items: start;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.sport-selection {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.sport-selection :deep(.q-btn) {
  max-width: 100%;
}

.sport-selection :deep(.q-btn__content) {
  white-space: normal;
  overflow-wrap: anywhere;
}

.date-selection,
.keyword-selection {
  min-width: 0;
}

.date-selection :deep(.q-field + .q-field),
.date-selection :deep(.q-field + .q-btn),
.keyword-selection :deep(.q-field + .q-checkbox) {
  margin-top: 1rem;
}

.search-actions {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.filter-select {
  display: block;
  width: 100%;
  font: inherit;
}

.multi-select {
  min-height: 5rem;
}

.competition-results :deep(table) {
  table-layout: fixed;
  width: 100%;
}

.competition-result,
.competition-results :deep(td) {
  overflow-wrap: anywhere;
}

.competition-link {
  color: inherit;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
