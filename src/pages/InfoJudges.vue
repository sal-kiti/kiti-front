<template>
  <q-page padding>
    <h1>{{ $t('info_page.judges') }}</h1>
    <p v-if="sports.loading.value" role="status">{{ $t('competition.loading_sports') }}</p>
    <q-banner v-else-if="sports.error.value" class="text-negative q-mb-md" role="alert">
      {{ $t('competition.sports_error') }}
      <template #action><q-btn flat :label="$t('retry')" @click="sports.load" /></template>
    </q-banner>
    <p v-else-if="sports.items.value.length === 0" role="status">
      {{ $t('competition.sports_empty') }}
    </p>

    <div class="sport-selection" role="group" :aria-label="$t('competition.sport')">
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
    </div>

    <p v-if="sport === null" role="status">{{ $t('info_page.select_judge_sport') }}</p>
    <template v-else>
      <q-banner v-if="error" class="text-negative q-mb-md" role="alert">
        {{ $t('info_page.judges_error') }}
        <template #action>
          <q-btn flat :label="$t('retry')" @click="loadAthletes" />
        </template>
      </q-banner>
      <p v-else-if="loading" role="status">{{ $t('info_page.loading_judges') }}</p>
      <template v-else>
        <p>{{ $t('info_page.judges_count', { count }) }}</p>
        <p v-if="athletes.length === 0" role="status">{{ $t('info_page.no_judges') }}</p>
        <div
          v-else
          class="table-scroll"
          role="region"
          tabindex="0"
          :aria-label="$t('info_page.judges')"
        >
          <table>
            <caption class="visually-hidden">
              {{
                $t('info_page.judges')
              }}
            </caption>
            <thead>
              <tr>
                <th scope="col">{{ $t('athlete_page.sport_id') }}</th>
                <th scope="col">{{ $t('name') }}</th>
                <th scope="col">{{ $t('info_page.merits') }}</th>
                <th scope="col">{{ $t('stats.club') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="athlete in athletes"
                :key="athlete.id"
                class="clickable-row"
                @click="openAthlete(athlete.id)"
              >
                <td>{{ athlete.sport_id }}</td>
                <td>
                  <router-link
                    class="internal-link"
                    :to="{ name: 'athlete-details', params: { id: athlete.id } }"
                    @click.stop
                  >
                    {{ athlete.first_name }} {{ athlete.last_name }}
                  </router-link>
                </td>
                <td>{{ merits(athlete) }}</td>
                <td>{{ athlete.organization_info?.name }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <q-pagination
          v-if="numPages > 1"
          :model-value="page"
          :max="numPages"
          :aria-label="$t('results.pagination')"
          direction-links
          @update:model-value="selectPage"
        />
      </template>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useReferenceList } from '@/composables/useReferenceList'
import { getSports } from '@/services/kiti/competitions'
import { getAthletes, type Athlete } from '@/services/kiti/athletes'

const pageSize = 100
const route = useRoute()
const router = useRouter()
const { locale } = useI18n()
const sports = useReferenceList(getSports)
const athletes = ref<Athlete[]>([])
const count = ref(0)
const numPages = ref(1)
const loading = ref(false)
const error = ref(false)
let generation = 0

const sport = computed(() => {
  const value = typeof route.query.sport === 'string' ? Number(route.query.sport) : NaN
  return Number.isSafeInteger(value) && value > 0 ? value : null
})
const page = computed(() => {
  const value = typeof route.query.page === 'string' ? Number(route.query.page) : NaN
  return Number.isSafeInteger(value) && value > 0 ? value : 1
})

function merits(athlete: Athlete) {
  return (athlete.info ?? [])
    .filter((item) => item.type === 'merit')
    .map((item) => item.value)
    .join(', ')
}

function selectSport(id: number) {
  if (id !== sport.value) void router.push({ query: { sport: String(id) } })
}

function openAthlete(id: number) {
  void router.push({ name: 'athlete-details', params: { id } })
}

function selectPage(value: number) {
  void router.push({ query: { ...route.query, page: String(value) } })
}

async function loadAthletes() {
  const request = ++generation
  if (sport.value === null) {
    athletes.value = []
    count.value = 0
    numPages.value = 1
    loading.value = false
    error.value = false
    return
  }
  loading.value = true
  error.value = false
  try {
    const data = await getAthletes({
      search: '',
      limit: pageSize,
      info: 'merit',
      sport: sport.value,
      page: page.value,
    })
    if (request === generation) {
      athletes.value = data.results
      count.value = data.count
      numPages.value = data.num_page
    }
  } catch {
    if (request === generation) {
      athletes.value = []
      count.value = 0
      error.value = true
    }
  } finally {
    if (request === generation) loading.value = false
  }
}

watch([sport, page], () => void loadAthletes(), { immediate: true })
watch(locale, () => {
  void sports.load()
  void loadAthletes()
})
void sports.load()
</script>

<style scoped lang="scss">
.sport-selection {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1rem;
}
.table-scroll {
  max-width: 100%;
  overflow-x: auto;
}
table {
  border-collapse: collapse;
  width: 100%;
  min-width: 38rem;
}
th,
td {
  text-align: left;
  padding: 0.4rem 0.6rem;
  border-bottom: 1px solid currentColor;
}
.clickable-row {
  cursor: pointer;
}
.clickable-row:hover {
  background: rgb(128 128 128 / 12%);
}
</style>
