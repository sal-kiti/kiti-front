<template>
  <q-page padding :aria-busy="loading">
    <h1>{{ $t('pelias.title') }}</h1>
    <q-banner v-if="!canImport" role="alert" class="text-negative">
      {{ $t('pelias.permission_denied') }}
    </q-banner>
    <template v-else>
      <q-banner v-if="error" role="alert" class="text-negative q-mb-md">{{ $t(error) }}</q-banner>
      <p v-if="loading" aria-live="polite" aria-atomic="true">{{ $t('pelias.loading') }}</p>
      <form class="pelias-form" @submit.prevent="loadYear">
        <q-input
          v-model.number="year"
          type="number"
          min="2004"
          :max="currentYear"
          :label="$t('pelias.year')"
          :disable="loading || !!ready"
        />
        <q-btn
          type="submit"
          color="primary"
          :label="$t('pelias.load')"
          :disable="loading || !!ready"
        />
      </form>

      <template v-if="!ready">
        <p
          v-if="searched && !competitions.length && !loading"
          aria-live="polite"
          aria-atomic="true"
        >
          {{ $t('pelias.no_competitions') }}
        </p>
        <section v-if="competitions.length" :aria-label="$t('pelias.competitions')">
          <label for="pelias-competition">{{ $t('pelias.competitions') }}</label>
          <select
            id="pelias-competition"
            v-model="selectedCompetitionId"
            :disabled="loading"
            @change="selectCompetition"
          >
            <option :value="null">{{ $t('pelias.select') }}</option>
            <option v-for="item in competitions" :key="item.id" :value="item.id">
              {{ item.enddate }} — {{ item.name }}
            </option>
          </select>
        </section>
        <section v-if="selectedCompetition && divisionsLoaded">
          <p v-if="!divisions.length" aria-live="polite" aria-atomic="true">
            {{ $t('pelias.no_divisions') }}
          </p>
          <template v-else>
            <label for="pelias-division">{{ $t('pelias.division') }}</label>
            <select id="pelias-division" v-model="divisionId" :disabled="loading">
              <option :value="null">{{ $t('pelias.select') }}</option>
              <option v-for="item in divisions" :key="item.id" :value="item.id">
                {{ item.name }}
              </option>
            </select>
            <label for="pelias-level">{{ $t('pelias.level') }}</label>
            <select id="pelias-level" v-model="levelId" :disabled="loading">
              <option :value="null">{{ $t('pelias.select') }}</option>
              <option v-for="level in levels" :key="level.id" :value="level.id">
                {{ level.name }}
              </option>
            </select>
            <q-checkbox v-model="dryRun" :label="$t('result_import.dry_run')" :disable="loading" />
            <p>{{ $t('pelias.creation_notice') }}</p>
            <q-btn
              color="primary"
              :label="$t('pelias.prepare')"
              :disable="loading || !divisionId || !levelId"
              @click="prepare"
            />
          </template>
        </section>
      </template>
      <ResultImport
        v-if="ready"
        :competition-id="ready.id"
        :source-rows="ready.rows"
        :source-dry-run="dryRun"
      />
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import ResultImport from '@/pages/ResultImport.vue'
import eventsAPI from '@/services/kiti/events'
import {
  createCompetition,
  getAllReferenceItems,
  getCompetitionLevels,
  getCompetitionTypes,
} from '@/services/kiti/competitions'
import type { components } from '@/services/kiti/schema'
import {
  getPeliasCompetitions,
  getPeliasDiscipline,
  getPeliasDivisions,
  getPeliasScores,
  type PeliasCompetition,
  type PeliasDiscipline,
  type PeliasDivision,
} from '@/services/pelias'
import { useAppStore } from '@/stores/app'
import { peliasScoresToRows } from '@/utils/pelias'
import type { ResultImportRow } from '@/utils/resultImport'

type Event = components['schemas']['Event']
type Competition = components['schemas']['Competition']
type Organization = components['schemas']['Organization']
type CompetitionLevel = components['schemas']['CompetitionLevel']

const defaultCompetitionLevel = 8
const app = useAppStore()
const canImport = computed(
  () => app.userStatus === 'ready' && app.user.is_authenticated && app.editMode,
)
const currentYear = new Date().getFullYear()
const year = ref(currentYear)
const competitions = ref<PeliasCompetition[]>([])
const selectedCompetitionId = ref<number | null>(null)
const selectedCompetition = computed(() =>
  competitions.value.find((item) => item.id === selectedCompetitionId.value),
)
const divisions = ref<PeliasDivision[]>([])
const discipline = ref<PeliasDiscipline | null>(null)
const levels = ref<CompetitionLevel[]>([])
const divisionId = ref<number | null>(null)
const levelId = ref<number | null>(null)
const dryRun = ref(true)
const ready = ref<{ id: number; rows: ResultImportRow[] } | null>(null)
const loading = ref(false)
const searched = ref(false)
const divisionsLoaded = ref(false)
const error = ref('')
let generation = 0

async function loadYear() {
  if (
    !canImport.value ||
    loading.value ||
    !Number.isInteger(year.value) ||
    year.value < 2004 ||
    year.value > currentYear
  )
    return
  const request = ++generation
  loading.value = true
  searched.value = false
  error.value = ''
  competitions.value = []
  selectedCompetitionId.value = null
  divisions.value = []
  divisionsLoaded.value = false
  try {
    const [items, competitionLevels] = await Promise.all([
      getPeliasCompetitions(year.value),
      getCompetitionLevels(),
    ])
    if (request !== generation) return
    competitions.value = items
    levels.value = competitionLevels.filter((item) => !item.historical)
    if (!levels.value.some((item) => item.id === levelId.value)) {
      levelId.value = levels.value.some((item) => item.id === defaultCompetitionLevel)
        ? defaultCompetitionLevel
        : null
    }
    searched.value = true
  } catch {
    if (request === generation) error.value = 'pelias.load_error'
  } finally {
    if (request === generation) loading.value = false
  }
}

async function selectCompetition() {
  const item = selectedCompetition.value
  const request = ++generation
  divisions.value = []
  divisionId.value = null
  discipline.value = null
  divisionsLoaded.value = false
  error.value = ''
  if (!item) return
  loading.value = true
  try {
    const [divisionData, disciplineData] = await Promise.all([
      getPeliasDivisions(item.id),
      getPeliasDiscipline(item.discipline_id),
    ])
    if (request !== generation) return
    divisions.value = divisionData
    discipline.value = disciplineData
    divisionsLoaded.value = true
  } catch {
    if (request === generation) error.value = 'pelias.load_error'
  } finally {
    if (request === generation) loading.value = false
  }
}

function findMatchingType(
  types: Awaited<ReturnType<typeof getCompetitionTypes>>,
  division: PeliasDivision,
  selectedDiscipline: PeliasDiscipline,
) {
  const exactMatches = types.filter(
    (type) => type.name === `${selectedDiscipline.name} ${division.name}`,
  )
  const matchingTypes = exactMatches.length
    ? exactMatches
    : types.filter((type) => type.name === division.name)
  if (matchingTypes.length !== 1) {
    error.value = 'pelias.type_ambiguous'
    return null
  }
  return matchingTypes[0]!
}

async function findOrCreateEvent(
  item: PeliasCompetition,
  matches: Event[],
  request: number,
): Promise<Event | null> {
  if (matches.length > 1) {
    error.value = 'pelias.event_ambiguous'
    return null
  }
  const existing = matches[0]
  if (existing) return existing
  if (dryRun.value) {
    error.value = 'pelias.preview_requires_existing'
    return null
  }
  const organizations = await getAllReferenceItems<Organization>('organizations/', {
    abbreviation: item.club_shortname,
  })
  if (request !== generation) return null
  if (organizations.length !== 1) {
    error.value = 'pelias.organization_ambiguous'
    return null
  }
  if (!canImport.value) {
    error.value = 'pelias.permission_denied'
    return null
  }
  return (
    await eventsAPI.createEvent({
      date_start: item.enddate,
      date_end: item.enddate,
      name: item.name,
      location: item.location,
      organization: organizations[0]!.id,
      description: '',
      toc_agreement: true,
    })
  ).data
}

async function findOrCreateCompetition(
  event: Event,
  type: Awaited<ReturnType<typeof getCompetitionTypes>>[number],
  selectedLevel: CompetitionLevel,
  request: number,
): Promise<{ id: number } | null> {
  const existing = await getAllReferenceItems<Competition>('competitions/', {
    event: event.id,
    type: type.id,
  })
  if (request !== generation) return null
  if (existing.length > 1) {
    error.value = 'pelias.competition_ambiguous'
    return null
  }
  const matched = existing[0]
  if (matched && matched.level !== selectedLevel.id) {
    error.value = 'pelias.level_mismatch'
    return null
  }
  if (!matched && dryRun.value) {
    error.value = 'pelias.preview_requires_existing'
    return null
  }
  if (!canImport.value) {
    error.value = 'pelias.permission_denied'
    return null
  }
  if (matched) return { id: matched.id }
  const competition = await createCompetition({
    date_start: event.date_start,
    date_end: event.date_end,
    event: event.id,
    level: selectedLevel.id,
    location: event.location,
    name: event.name,
    description: '',
    organization: event.organization,
    type: type.id,
    ...(type.layout === undefined ? {} : { layout: type.layout }),
  })
  return { id: competition.id }
}

async function prepare() {
  const item = selectedCompetition.value
  const division = divisions.value.find((value) => value.id === divisionId.value)
  const selectedLevel = levels.value.find((value) => value.id === levelId.value)
  const selectedDiscipline = discipline.value
  if (
    !canImport.value ||
    loading.value ||
    !item ||
    !division ||
    !selectedDiscipline ||
    !selectedLevel
  )
    return
  loading.value = true
  error.value = ''
  const request = generation
  try {
    const [scores, types, matches] = await Promise.all([
      getPeliasScores(item.id, division.id),
      getCompetitionTypes(),
      getAllReferenceItems<Event>('events/', {
        name: item.name,
        start: item.enddate,
        until: item.enddate,
      }),
    ])
    if (request !== generation) return
    if (!scores.length) {
      error.value = 'pelias.no_scores'
      return
    }
    const type = findMatchingType(types, division, selectedDiscipline)
    if (!type) return
    const event = await findOrCreateEvent(item, matches, request)
    if (!event || request !== generation) return
    if (!event.permissions.update) {
      error.value = 'pelias.permission_denied'
      return
    }
    const competition = await findOrCreateCompetition(event, type, selectedLevel, request)
    if (!competition || request !== generation) return
    ready.value = { id: competition.id, rows: peliasScoresToRows(scores) }
  } catch {
    if (request === generation) error.value = 'pelias.prepare_error'
  } finally {
    if (request === generation) loading.value = false
  }
}

onUnmounted(() => generation++)
</script>

<style scoped>
.pelias-form,
section {
  display: grid;
  gap: 0.75rem;
  max-width: 40rem;
  margin-bottom: 1.5rem;
}
select {
  font: inherit;
  width: 100%;
  min-height: 2.75rem;
}
</style>
