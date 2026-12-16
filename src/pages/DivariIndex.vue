<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAppStore } from '@/stores/app'
import {
  getDivariCompetitions,
  getDivariSeasons,
  getDivariSeasonResults,
  type DivariBowType,
  type DivariCompetition,
  type DivariSeason,
  type DivariSeasonResult,
} from '@/services/kiti/divari'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const app = useAppStore()

const seasons = ref<DivariSeason[]>([])
const competitions = ref<DivariCompetition[]>([])
const results = ref<DivariSeasonResult[]>([])
const seasonId = ref<number | null>(null)
const bowType = ref<DivariBowType>('recurve')
const showCompetitions = ref(false)
const loading = ref(true)
const error = ref(false)

const selectedSeason = computed(() => seasons.value.find((season) => season.id === seasonId.value))

const divisions = computed(() => {
  const grouped = new Map<number, DivariSeasonResult[]>()
  for (const item of results.value) {
    const division = item.team.division
    grouped.set(division, [...(grouped.get(division) ?? []), item])
  }
  return [...grouped.entries()].sort(([a], [b]) => a - b)
})

async function loadSeasons() {
  loading.value = true
  error.value = false
  try {
    seasons.value = await getDivariSeasons()
    const requestedSeason = Number(route.query.season)
    seasonId.value =
      seasons.value.find((season) => season.id === requestedSeason)?.id ??
      seasons.value[0]?.id ??
      null
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

async function loadSeasonData() {
  if (!selectedSeason.value) return
  loading.value = true
  error.value = false
  try {
    if (showCompetitions.value) {
      competitions.value = await getDivariCompetitions(
        selectedSeason.value.date_start,
        selectedSeason.value.date_end,
      )
      results.value = []
    } else {
      results.value = await getDivariSeasonResults(selectedSeason.value.id, bowType.value)
      competitions.value = []
    }
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

function selectSeason(id: number) {
  seasonId.value = id
  void router.replace({ query: { ...route.query, season: String(id) } })
}

function selectBowType(type: DivariBowType) {
  showCompetitions.value = false
  bowType.value = type
  void router.replace({ query: { season: String(seasonId.value), bow_type: type } })
}

function selectCompetitions() {
  showCompetitions.value = true
  void router.replace({ query: { season: String(seasonId.value), competitions: 'true' } })
}

watch([seasonId, bowType, showCompetitions], loadSeasonData)

onMounted(async () => {
  const requestedBowType = route.query.bow_type
  if (
    requestedBowType === 'recurve' ||
    requestedBowType === 'compound' ||
    requestedBowType === 'barebow'
  ) {
    bowType.value = requestedBowType
  }
  showCompetitions.value = route.query.competitions === 'true'
  await loadSeasons()
})
</script>

<template>
  <q-page class="q-pa-md" :aria-busy="loading">
    <h1 class="text-h4">{{ t('divari.title') }}</h1>
    <q-btn
      v-if="app.editMode"
      :to="{ name: 'divari-competition-add' }"
      color="primary"
      :label="t('divari.competition_add')"
      class="q-mb-md"
    />

    <q-banner v-if="error" class="bg-negative text-white" role="alert">
      {{ t('error_loading') }}
      <template #action>
        <q-btn flat :label="t('retry')" @click="loadSeasons" />
      </template>
    </q-banner>

    <q-inner-loading :showing="loading">
      <q-spinner size="32px" :label="t('divari.loading')" />
    </q-inner-loading>

    <template v-if="!loading && !error">
      <p v-if="seasons.length === 0">{{ t('divari.no_seasons') }}</p>
      <div v-else>
        <h2 class="text-h6">{{ t('divari.season') }}</h2>
        <div class="row q-gutter-sm">
          <q-btn
            v-for="season in seasons"
            :key="season.id"
            :outline="seasonId !== season.id"
            :unelevated="seasonId === season.id"
            :color="seasonId === season.id ? 'primary' : undefined"
            :aria-pressed="seasonId === season.id"
            :label="season.name"
            @click="selectSeason(season.id)"
          />
        </div>

        <h2 class="text-h6 q-mt-md">{{ t('divari.bow_type') }}</h2>
        <div class="row q-gutter-sm">
          <q-btn
            v-for="type in ['recurve', 'compound', 'barebow'] as DivariBowType[]"
            :key="type"
            :outline="bowType !== type || showCompetitions"
            :unelevated="bowType === type && !showCompetitions"
            :color="bowType === type && !showCompetitions ? 'primary' : undefined"
            :aria-pressed="bowType === type && !showCompetitions"
            :label="t(`divari.bow_types.${type}`)"
            @click="selectBowType(type)"
          />
          <q-btn
            :outline="!showCompetitions"
            :unelevated="showCompetitions"
            :color="showCompetitions ? 'primary' : undefined"
            :aria-pressed="showCompetitions"
            :label="t('divari.competitions')"
            @click="selectCompetitions"
          />
        </div>

        <template v-if="showCompetitions">
          <h2 class="text-h6 q-mt-md">{{ t('divari.competitions') }}</h2>
          <p v-if="competitions.length === 0">{{ t('divari.no_competitions') }}</p>
          <q-list v-else bordered separator>
            <q-item
              v-for="competition in competitions"
              :key="competition.id"
              :to="{ name: 'divari-competition', params: { id: competition.id } }"
            >
              <q-item-section>{{ competition.organization }}</q-item-section>
              <q-item-section side>{{ competition.date }}</q-item-section>
            </q-item>
          </q-list>
        </template>

        <template v-else>
          <p v-if="results.length === 0" class="q-mt-md">{{ t('divari.no_results') }}</p>
          <section v-for="[division, divisionResults] in divisions" :key="division" class="q-mt-md">
            <h2 class="text-h6">{{ t('divari.division') }} {{ division }}</h2>
            <div class="results-table">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{{ t('divari.team') }}</th>
                    <th scope="col">{{ t('divari.result') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="item in divisionResults" :key="item.id">
                    <td>{{ item.team.organization }} {{ item.team.number }}</td>
                    <td>{{ item.result }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </template>
      </div>
    </template>
  </q-page>
</template>
