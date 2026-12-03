<template>
  <q-page padding :aria-busy="loading">
    <h1>{{ $t('stats.pohjolan_malja') }}</h1>
    <router-link class="internal-link" :to="{ name: 'statistics' }">{{
      $t('statistics')
    }}</router-link>

    <fieldset class="native-fieldset year-selection">
      <legend class="visually-hidden">{{ $t('stats.year') }}</legend>
      <q-btn
        v-for="item in years"
        :key="item"
        type="button"
        :outline="year !== item"
        :unelevated="year === item"
        :color="year === item ? 'primary' : undefined"
        :aria-pressed="year === item"
        :label="String(item)"
        @click="selectYear(item)"
      />
    </fieldset>

    <q-banner v-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t('stats.malja_error') }}
      <template #action><q-btn flat :label="$t('retry')" @click="load" /></template>
    </q-banner>
    <p v-else-if="loading" aria-live="polite" aria-atomic="true">{{ $t('stats.malja_loading') }}</p>
    <p v-else-if="rows.length === 0" aria-live="polite" aria-atomic="true">
      {{ $t('stats.malja_empty') }}
    </p>
    <section v-else class="table-scroll" :aria-label="$t('stats.pohjolan_malja')">
      <table>
        <caption class="visually-hidden">
          {{
            $t('stats.pohjolan_malja')
          }}
          {{
            year
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col">{{ $t('stats.club') }}</th>
            <th scope="col">{{ $t('info_page.abbreviation') }}</th>
            <th scope="col">{{ $t('stats.points') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.organization.id">
            <td>{{ row.organization.name }}</td>
            <td>{{ row.organization.abbreviation }}</td>
            <td>{{ row.value }}</td>
          </tr>
        </tbody>
      </table>
    </section>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getPohjolanMalja, type PohjolanMaljaRow } from '@/services/kiti/statistics'

const firstYear = 2020
const route = useRoute()
const router = useRouter()
const currentYear = new Date().getFullYear()
const years = new Set(
  Array.from({ length: Math.max(currentYear - firstYear + 1, 1) }, (_, i) => firstYear + i),
)
const rows = ref<PohjolanMaljaRow[]>([])
const loading = ref(false)
const error = ref(false)
let generation = 0

const year = computed(() => {
  const value = typeof route.query.year === 'string' ? Number(route.query.year) : Number.NaN
  return years.has(value) ? value : currentYear
})

function selectYear(value: number) {
  if (value !== year.value) void router.push({ query: { year: String(value) } })
}

async function load() {
  const request = ++generation
  loading.value = true
  error.value = false
  try {
    const data = await getPohjolanMalja(year.value)
    if (request === generation) rows.value = data
  } catch {
    if (request === generation) {
      rows.value = []
      error.value = true
    }
  } finally {
    if (request === generation) loading.value = false
  }
}

watch(year, () => void load(), { immediate: true })
</script>

<style scoped lang="scss">
.year-selection {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 1rem 0;
}
.table-scroll {
  max-width: 100%;
  overflow-x: auto;
}
table {
  border-collapse: collapse;
  width: 100%;
  min-width: 24rem;
}
th,
td {
  text-align: left;
  padding: 0.4rem 0.6rem;
  border-bottom: 1px solid currentColor;
}
</style>
