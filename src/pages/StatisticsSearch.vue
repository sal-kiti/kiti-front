<template>
  <q-page padding>
    <h1>{{ $t('statistics') }}</h1>
    <div class="section-links">
      <q-btn outline no-caps :label="$t('stats.saved_links')" :to="{ name: 'statistics-links' }" />
      <q-btn
        v-for="featureLink in visibleFeatureLinks"
        :key="featureLink.routeName"
        outline
        no-caps
        :label="$t(featureLink.titleKey)"
        :to="{ name: featureLink.routeName }"
      />
    </div>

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

    <p v-if="sport === null" aria-live="polite" aria-atomic="true">
      {{ $t('stats.select_sport') }}
    </p>
    <form v-else class="search-form" @submit.prevent="submit">
      <MultiSelectField
        v-if="divisionFilter"
        id="stats-division"
        :model-value="form.division"
        :label="$t('statistics_divisions.division')"
        :options="divisions.items.value"
        :disabled="divisions.loading.value"
        @update:model-value="selectDivisions"
      />
      <MultiSelectField
        id="stats-category"
        v-model="form.category"
        :label="$t('stats.category')"
        :options="categoryOptions"
        :disabled="categories.loading.value"
      />
      <MultiSelectField
        id="stats-level"
        v-model="form.level"
        :label="$t('competition.level')"
        :options="levels.items.value"
        :disabled="levels.loading.value"
      />
      <MultiSelectField
        id="stats-type"
        v-model="form.type"
        :label="$t('competition.type')"
        :options="types.items.value"
        :disabled="types.loading.value"
      />
      <fieldset class="native-fieldset date-selection">
        <legend id="stats-date-heading" class="filter-heading">{{ $t('date') }}</legend>
        <q-input
          v-model="form.start"
          type="date"
          :label="$t('competition.date_start')"
          stack-label
          outlined
        />
        <q-input
          v-model="form.end"
          type="date"
          :label="$t('competition.date_end')"
          stack-label
          outlined
        />
        <q-btn type="button" outline :label="$t('competition.current_year')" @click="setYear" />
      </fieldset>

      <template v-if="showExtras">
        <MultiSelectField
          id="stats-organization"
          v-model="form.organization"
          :label="$t('stats.club')"
          :options="organizations.items.value"
          :disabled="organizations.loading.value"
        />
        <fieldset class="native-fieldset extra-selection">
          <legend id="stats-extra-heading" class="filter-heading">{{ $t('stats.extras') }}</legend>
          <q-select
            v-model="form.maxResults"
            :options="maxResultOptions.map(String)"
            :label="$t('stats.max_results')"
            outlined
          />
          <q-select
            v-if="genderFilter"
            v-model="form.gender"
            :options="genderOptions"
            :label="$t('statistics_gender.gender')"
            emit-value
            map-options
            outlined
          />
          <q-checkbox v-model="form.approved" :label="$t('stats.approved_only')" />
          <q-checkbox v-model="form.trial" :label="$t('stats.trial_only')" />
          <q-checkbox v-model="form.external" :label="$t('stats.external')" />
        </fieldset>
        <fieldset class="native-fieldset extra-selection">
          <legend id="stats-result-heading" class="filter-heading">{{ $t('stats.result') }}</legend>
          <q-input v-model="form.resultGte" :label="$t('stats.result_greater')" outlined />
          <q-input v-model="form.resultLte" :label="$t('stats.result_less')" outlined />
          <q-select
            v-model="form.groupResults"
            :options="groupOptions"
            :label="$t('stats.group_results')"
            :hint="$t('stats.group_results_description')"
            emit-value
            map-options
            outlined
          />
        </fieldset>
      </template>

      <div class="search-actions">
        <q-btn type="submit" color="primary" :label="$t('search')" />
        <q-btn type="button" outline :label="$t('competition.reset')" @click="reset" />
        <q-btn
          type="button"
          outline
          :aria-pressed="showExtras"
          :label="$t('stats.show_extras')"
          @click="showExtras = !showExtras"
        />
      </div>
    </form>

    <StatisticsLinkSave v-if="searchQuery && canSave" :query="searchQuery" />
    <StatisticsResults v-if="searchQuery" :query="searchQuery" />
  </q-page>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import MultiSelectField from '@/components/MultiSelectField.vue'
import StatisticsResults from '@/components/StatisticsResults.vue'
import StatisticsLinkSave from '@/components/StatisticsLinkSave.vue'
import { useAppStore } from '@/stores/app'
import { getActiveOrganizationProfile } from '@/organization/active'
import {
  getFeatureLinks,
  hasStatisticsFilter,
  isFeatureLinkVisible,
  type StatisticsFilter,
} from '@/features/registry'
import { useReferenceList } from '@/composables/useReferenceList'
import { useSingleSport } from '@/composables/useSingleSport'
import { getCompetitionLevels, getSports } from '@/services/kiti/competitions'
import {
  getCategories,
  getDivisions,
  getOrganizations,
  getStatisticsCompetitionTypes,
  type StatisticsQuery,
} from '@/services/kiti/statistics'
import {
  emptyForm,
  formToQuery,
  formToSearch,
  hasExtraValues,
  maxResultOptions,
  parseForm,
  parseSport,
  clearDisabledFilters,
  canCreateStatisticsLinks,
} from '@/utils/statistics'

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n()
const app = useAppStore()
const visibleFeatureLinks = computed(() =>
  getFeatureLinks(getActiveOrganizationProfile(), 'statisticsLink').filter((link) =>
    isFeatureLinkVisible(link, app),
  ),
)
const canSave = computed(() => app.editMode && canCreateStatisticsLinks(app))
const sport = ref<number | null>(null)
const form = reactive(emptyForm())
const showExtras = ref(false)
const searchQuery = ref<StatisticsQuery | null>(null)

const sports = useReferenceList(getSports)
const singleSport = useSingleSport(
  sports.items,
  () => sport.value === null,
  (item) => void router.replace({ query: { sport: String(item.id) } }),
)
const sportChosenAutomatically = computed(() => sport.value === singleSport.value?.id)
const levels = useReferenceList(getCompetitionLevels)
const organizations = useReferenceList(getOrganizations)
const categories = useReferenceList(() => getCategories(sport.value!))
const types = useReferenceList(() => getStatisticsCompetitionTypes(sport.value!))
const isFilterEnabled = (filter: StatisticsFilter) =>
  hasStatisticsFilter(getActiveOrganizationProfile(), filter)
const divisionFilter = isFilterEnabled('division')
const genderFilter = isFilterEnabled('gender')
const divisions = useReferenceList(() => getDivisions(sport.value!))
/** The sport's own lists; divisions only when an enabled feature adds the division filter. */
const sportLists = [categories, types, ...(divisionFilter ? [divisions] : [])]
const referenceError = computed(
  () =>
    levels.error.value || organizations.error.value || sportLists.some((list) => list.error.value),
)
/** With divisions selected, only their categories are offered. */
const categoryOptions = computed(() =>
  form.division.length === 0
    ? categories.items.value
    : categories.items.value.filter((item) => form.division.includes(String(item.division))),
)
const genderOptions = computed(() => [
  { label: t('statistics_gender.all'), value: '' },
  { label: t('statistics_gender.men'), value: 'M' },
  { label: t('statistics_gender.women'), value: 'W' },
])
const groupOptions = computed(() => [
  { label: t('stats.not_grouped'), value: '' },
  ...Array.from({ length: 10 }, (_, index) => ({
    label: String(index + 1),
    value: String(index + 1),
  })),
])

function loadSportLists() {
  for (const list of sportLists) void list.load()
}

function loadSportData() {
  void levels.load()
  if (showExtras.value) void organizations.load()
  loadSportLists()
}

/** Selected categories outside the chosen divisions are dropped, as they would match nothing. */
function selectDivisions(value: string[]) {
  form.division = value
  const offered = new Set(categoryOptions.value.map((item) => String(item.id)))
  form.category = form.category.filter((id) => offered.has(id))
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

function setYear() {
  const year = new Date().getFullYear()
  form.start = `${year}-01-01`
  form.end = `${year}-12-31`
}

watch(
  () => route.query,
  (query) => {
    const previous = sport.value
    sport.value = parseSport(query)
    Object.assign(form, emptyForm(), sport.value === null ? {} : parseForm(query))
    clearDisabledFilters(form, isFilterEnabled)
    showExtras.value = hasExtraValues(form)
    if (sport.value !== previous) {
      if (sport.value === null) {
        for (const list of sportLists) list.clear()
      } else {
        loadSportLists()
      }
    }
    searchQuery.value = sport.value !== null && query.load ? formToSearch(sport.value, form) : null
  },
  { immediate: true },
)

void sports.load()
void levels.load()
watch(
  showExtras,
  (shown) => {
    if (shown && organizations.items.value.length === 0 && !organizations.loading.value) {
      void organizations.load()
    }
  },
  { immediate: true },
)
watch(locale, () => {
  void sports.load()
  void levels.load()
  if (showExtras.value) void organizations.load()
  if (sport.value !== null) loadSportLists()
})
</script>

<style scoped>
.section-links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.section-links :deep(.q-btn__content) {
  white-space: normal;
  overflow-wrap: anywhere;
}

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

.date-selection :deep(.q-field + .q-field),
.date-selection :deep(.q-field + .q-btn),
.extra-selection :deep(.q-field + .q-field),
.extra-selection :deep(.q-field + .q-checkbox) {
  margin-top: 1rem;
}

.search-actions {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
</style>
