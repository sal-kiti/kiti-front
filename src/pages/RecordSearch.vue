<template>
  <q-page padding>
    <h1>{{ $t('record', 2) }}</h1>

    <p v-if="sports.loading.value" aria-live="polite" aria-atomic="true">
      {{ $t('competition.loading_sports') }}
    </p>
    <q-banner v-else-if="sports.error.value" class="text-negative q-mb-md" role="alert">
      {{ $t('competition.sports_error') }}
      <template #action><q-btn flat :label="$t('retry')" @click="sports.load" /></template>
    </q-banner>
    <p v-else-if="sports.items.value.length === 0" aria-live="polite" aria-atomic="true">
      {{ $t('competition.sports_empty') }}
    </p>
    <q-banner v-if="referenceError" class="text-negative q-mb-md" role="alert">
      {{ $t('stats.reference_error') }}
      <template #action><q-btn flat :label="$t('retry')" @click="loadSportData" /></template>
    </q-banner>

    <fieldset v-if="!sportChosenAutomatically" class="native-fieldset sport-selection">
      <legend class="visually-hidden">{{ $t('competition.sport') }}</legend>
      <q-btn
        v-for="item in sports.items.value"
        :key="item.id"
        type="button"
        :outline="sport !== item.id"
        :unelevated="sport === item.id"
        :color="sport === item.id ? 'primary' : undefined"
        :aria-pressed="sport === item.id"
        :label="item.name"
        @click="selectSport(item.id)"
      />
    </fieldset>
    <q-btn
      v-if="app.userStatus === 'ready' && (app.user.is_staff || app.user.is_superuser)"
      class="q-mb-md"
      outline
      :label="$t('record_page.show_unapproved')"
      @click="showUnapproved"
    />

    <p v-if="sport === null && !searchQuery" aria-live="polite" aria-atomic="true">
      {{ $t('record_page.select_sport') }}
    </p>
    <form v-if="sport !== null" class="search-form" @submit.prevent="submit">
      <div>
        <label for="record-level">{{ $t('record_page.choose_level') }}</label>
        <select id="record-level" v-model="form.level" :disabled="levels.loading.value">
          <option v-for="level in levels.items.value" :key="level.id" :value="String(level.id)">
            {{ level.name }}
          </option>
        </select>
      </div>
      <MultiSelectField
        id="record-category"
        v-model="form.category"
        :label="$t('stats.category')"
        :options="categories.items.value"
        :disabled="categories.loading.value"
      />
      <MultiSelectField
        id="record-type"
        v-model="form.type"
        :label="$t('competition.type')"
        :options="types.items.value"
        :disabled="types.loading.value"
      />
      <div class="checkboxes">
        <q-checkbox v-model="form.approved" :label="$t('record_page.include_approved')" />
        <q-checkbox v-model="form.preliminary" :label="$t('record_page.include_preliminary')" />
        <q-checkbox v-model="form.historical" :label="$t('record_page.include_historical')" />
      </div>
      <div class="search-actions">
        <q-btn type="submit" color="primary" :label="$t('search')" />
        <q-btn type="button" outline :label="$t('competition.reset')" @click="reset" />
      </div>
    </form>

    <RecordResults v-if="searchQuery" :query="searchQuery" />
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAppStore } from '@/stores/app'
import MultiSelectField from '@/components/MultiSelectField.vue'
import RecordResults from '@/components/RecordResults.vue'
import { useReferenceList } from '@/composables/useReferenceList'
import { useSingleSport } from '@/composables/useSingleSport'
import { getSports } from '@/services/kiti/competitions'
import { getCategories, getStatisticsCompetitionTypes } from '@/services/kiti/statistics'
import { getRecordLevels, type RecordQuery } from '@/services/kiti/records'
import {
  defaultLevel,
  emptyForm,
  formToQuery,
  formToSearch,
  parseForm,
  parseSport,
} from '@/utils/records'

const route = useRoute()
const router = useRouter()
const { locale } = useI18n()
const app = useAppStore()
const sport = ref<number | null>(null)
const form = reactive(emptyForm())
const searchQuery = ref<RecordQuery | null>(null)

const sports = useReferenceList(getSports)
// The unapproved record list is not limited to a sport, so it is left as it is.
const singleSport = useSingleSport(
  sports.items,
  () => sport.value === null && route.query.approved !== '0',
  (item) => void router.replace({ query: { sport: String(item.id) } }),
)
const sportChosenAutomatically = computed(() => sport.value === singleSport.value?.id)
const levels = useReferenceList(getRecordLevels)
const categories = useReferenceList(() => getCategories(sport.value!))
const types = useReferenceList(() => getStatisticsCompetitionTypes(sport.value!))
const referenceError = computed(
  () => levels.error.value || categories.error.value || types.error.value,
)

function loadSportData() {
  void levels.load().then(applyDefaultLevel)
  void categories.load()
  void types.load()
}

/** Searches wait for the default level, so that shared links without a level match the form. */
function updateSearch() {
  if (route.query.approved === '0' && sport.value === null) {
    searchQuery.value = { approved: false }
    return
  }
  const ready = form.level !== '' || levels.error.value
  searchQuery.value =
    sport.value !== null && route.query.load && ready ? formToSearch(sport.value, form) : null
}

function showUnapproved() {
  void router.push({ query: { approved: '0' } })
}

function applyDefaultLevel() {
  if (!form.level) form.level = defaultLevel(levels.items.value)
  updateSearch()
}

function selectSport(id: number) {
  if (id !== sport.value || route.query.load) void router.push({ query: { sport: String(id) } })
}

function submit() {
  if (sport.value !== null) void router.push({ query: formToQuery(sport.value, form) })
}

function reset() {
  if (sport.value !== null) void router.push({ query: { sport: String(sport.value) } })
}

watch(
  () => route.query,
  (query) => {
    const previous = sport.value
    sport.value = parseSport(query)
    Object.assign(form, emptyForm(), sport.value === null ? {} : parseForm(query))
    if (sport.value !== previous) {
      if (sport.value === null) {
        categories.clear()
        types.clear()
      } else {
        void categories.load()
        void types.load()
      }
    }
    applyDefaultLevel()
  },
  { immediate: true },
)

async function loadInitialReferences() {
  await Promise.all([sports.load(), levels.load()])
  applyDefaultLevel()
}

onMounted(() => {
  void loadInitialReferences()
})
watch(locale, () => {
  void sports.load()
  void levels.load()
  if (sport.value !== null) {
    void categories.load()
    void types.load()
  }
})
</script>

<style scoped>
.sport-selection {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.sport-selection :deep(.q-btn__content) {
  white-space: normal;
  overflow-wrap: anywhere;
}

.search-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  align-items: start;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.search-form select {
  display: block;
  width: 100%;
  font: inherit;
}

.checkboxes {
  display: flex;
  flex-direction: column;
}

.search-actions {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
</style>
