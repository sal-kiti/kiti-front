<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SjalRankingTable from '@/components/SjalRankingTable.vue'
import {
  historicalRankingDivisions,
  rollingRankingDivisions,
  type SjalRankingQuery,
} from '@/services/kiti/statistics'

const route = useRoute()
const router = useRouter()
const latestYear = new Date().getFullYear() - (new Date().getMonth() < 10 ? 1 : 0)
const years = Array.from({ length: Math.max(0, latestYear - 2016) }, (_, i) => latestYear - i)
const availableYears = new Set(years)
const selectedYear = computed(() => {
  const value = route.query.year
  if (typeof value !== 'string' || !/^\d{4}$/.test(value)) return null
  const year = Number(value)
  return availableYears.has(year) ? year : null
})
const query = computed<SjalRankingQuery | null>(() => {
  const division = route.query.division
  if (typeof division !== 'string') return null
  const rolling = rollingRankingDivisions.find((item) => item === division)
  if (route.query.rolling === 'true' && rolling) return { mode: 'rolling', division: rolling }
  const historical = historicalRankingDivisions.find((item) => item === division)
  if (historical && selectedYear.value !== null) {
    return { mode: 'historical', division: historical, year: selectedYear.value }
  }
  return null
})

async function selectRolling(division: string) {
  await router.push({ query: { division, rolling: 'true' } })
}

async function selectYear(year: number) {
  const division = historicalRankingDivisions.find((item) => item === route.query.division)
  await router.push({ query: { year: String(year), ...(division ? { division } : {}) } })
}

async function selectHistorical(division: string) {
  await router.push({
    query: {
      division,
      ...(selectedYear.value !== null ? { year: String(selectedYear.value) } : {}),
    },
  })
}
</script>

<template>
  <q-page padding>
    <h1>{{ $t('sjal.ranking') }}</h1>
    <fieldset class="native-fieldset ranking-selection">
      <legend>{{ $t('sjal.rolling') }}</legend>
      <q-btn
        v-for="division in rollingRankingDivisions"
        :key="division"
        class="q-ma-xs"
        :label="division.toUpperCase()"
        :outline="query?.mode !== 'rolling' || query.division !== division"
        :unelevated="query?.mode === 'rolling' && query.division === division"
        :color="query?.mode === 'rolling' && query.division === division ? 'primary' : undefined"
        :aria-pressed="query?.mode === 'rolling' && query.division === division"
        @click="selectRolling(division)"
      />
    </fieldset>
    <fieldset class="native-fieldset ranking-selection">
      <legend>{{ $t('sjal.historical') }}</legend>
      <div :aria-label="$t('sjal.season')">
        <q-btn
          v-for="year in years"
          :key="year"
          class="q-ma-xs"
          :label="`${year} - ${year + 1}`"
          :outline="selectedYear !== year"
          :unelevated="selectedYear === year"
          :color="selectedYear === year ? 'primary' : undefined"
          :aria-pressed="selectedYear === year"
          @click="selectYear(year)"
        />
      </div>
      <div :aria-label="$t('sjal.division')">
        <q-btn
          v-for="division in historicalRankingDivisions"
          :key="division"
          class="q-ma-xs"
          :label="$t(`sjal.${division}`)"
          :outline="route.query.division !== division"
          :unelevated="route.query.division === division"
          :color="route.query.division === division ? 'primary' : undefined"
          :aria-pressed="route.query.division === division"
          @click="selectHistorical(division)"
        />
      </div>
    </fieldset>
    <SjalRankingTable v-if="query" :query="query" />
    <p v-else>{{ $t('sjal.select') }}</p>
  </q-page>
</template>

<style scoped>
.ranking-selection {
  margin-bottom: 1rem;
}
</style>
