<template>
  <section aria-labelledby="statistics-results-heading" :aria-busy="loading">
    <h2 id="statistics-results-heading">
      {{ $t('stats.results') }}<template v-if="title">: {{ title }}</template>
    </h2>
    <p v-if="description">{{ description }}</p>
    <p v-if="loading" aria-live="polite" aria-atomic="true">{{ $t('stats.loading') }}</p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t('error_loading') }}
      <template #action><q-btn flat :label="$t('retry')" @click="load" /></template>
    </q-banner>
    <p v-else-if="rows.length === 0" aria-live="polite" aria-atomic="true">
      {{ $t('stats.empty') }}
    </p>
    <template v-else>
      <p aria-live="polite" aria-atomic="true">{{ $t('stats.count', { count }) }}</p>
      <div class="statistics-table">
        <table>
          <caption class="visually-hidden">
            {{
              $t('stats.results')
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">{{ $t('stats.athlete') }}</th>
              <th v-if="grouped" scope="col">{{ $t('stats.club') }}</th>
              <template v-else>
                <th scope="col" class="gt-sm">{{ $t('stats.club') }}</th>
                <th scope="col">{{ $t('stats.category') }}</th>
              </template>
              <th scope="col">{{ $t('stats.result') }}</th>
              <template v-if="!grouped">
                <th scope="col">{{ $t('competition.type') }}</th>
                <th scope="col" class="gt-sm">{{ $t('competition.level') }}</th>
                <th scope="col" class="gt-md">{{ $t('competition.title', 1) }}</th>
                <th scope="col" class="gt-md">{{ $t('date') }}</th>
              </template>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, index) in rows"
              :key="row.id"
              :class="{
                'highlighted-row': isHighlighted(index),
                'clickable-row': row.competition || row.athlete,
              }"
            >
              <td>
                <router-link
                  v-if="row.competition"
                  class="internal-link row-link"
                  :to="{ name: 'competition-details', params: { id: row.competition.id } }"
                  :aria-label="row.competition.name"
                >
                  {{ rank(index) }}
                </router-link>
                <template v-else>{{ rank(index) }}</template>
              </td>
              <td>
                <router-link
                  v-if="row.athlete"
                  class="internal-link"
                  :class="{ 'row-link': !row.competition }"
                  :to="{ name: 'athlete-details', params: { id: row.athlete.id } }"
                >
                  {{ row.athlete.first_name }} {{ row.athlete.last_name }}
                </router-link>
                <template v-else>
                  {{ $t('stats.team') }}: {{ row.last_name }}
                  <ul v-if="row.team_members?.length">
                    <li v-for="member in row.team_members" :key="member.id">
                      <router-link
                        class="internal-link"
                        :to="{ name: 'athlete-details', params: { id: member.id } }"
                      >
                        {{ member.first_name }} {{ member.last_name }}
                      </router-link>
                    </li>
                  </ul>
                </template>
              </td>
              <!-- The schema marks it required, but athletes may have no organization. -->
              <td v-if="grouped">{{ row.athlete?.organization_info?.abbreviation }}</td>
              <template v-else>
                <td class="gt-sm">{{ row.organization }}</td>
                <td>{{ row.category }}</td>
              </template>
              <td>
                <span v-if="isHighlighted(index)" class="visually-hidden">
                  {{ $t('stats.highlighted') }}
                </span>
                {{ formatDecimal(row.result, row.decimals) }}
                <span v-if="groupSize > 1">
                  ({{ formatDecimal(Number(row.result) / groupSize, 3) }})
                </span>
              </td>
              <template v-if="!grouped && row.competition">
                <td>{{ row.competition.type_info.abbreviation }}</td>
                <td class="gt-sm">{{ row.competition.level_info.abbreviation }}</td>
                <td class="gt-md">
                  <router-link
                    class="internal-link"
                    :to="{ name: 'competition-details', params: { id: row.competition.id } }"
                    @click.stop
                  >
                    {{ row.competition.name }}
                  </router-link>
                </td>
                <td class="gt-md">
                  <EventDateRange
                    :start="row.competition.date_start"
                    :end="row.competition.date_end"
                  />
                </td>
              </template>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="count > pageSize" class="row q-gutter-sm q-my-md">
        <q-btn
          flat
          :label="$t('stats.previous')"
          :disable="loading || page === 1"
          @click="changePage(-1)"
        />
        <span class="self-center" aria-live="polite" aria-atomic="true">
          {{ $t('stats.page', { page, total: Math.ceil(count / pageSize) }) }}
        </span>
        <q-btn
          flat
          :label="$t('stats.next')"
          :disable="loading || page * pageSize >= count"
          @click="changePage(1)"
        />
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import EventDateRange from '@/components/EventDateRange.vue'
import {
  getStatistics,
  getSavedStatistics,
  type StatisticsQuery,
  type StatisticsResult,
} from '@/services/kiti/statistics'
import { formatDecimal } from '@/utils/results'

const props = defineProps<{
  query: StatisticsQuery | { savedLink: string }
  title?: string
  description?: string
  highlight?: number | null
}>()
const { locale } = useI18n()
const rows = ref<StatisticsResult[]>([])
const count = ref(0)
const page = ref(1)
const loading = ref(false)
const error = ref(false)
const pageSize = ref(25)
const groupSize = computed(() =>
  'savedLink' in props.query
    ? Number(new URLSearchParams(props.query.savedLink).get('group_results')) || 0
    : (props.query.group_results ?? 0),
)
const grouped = computed(() => groupSize.value > 0)
let generation = 0

function isHighlighted(index: number) {
  return props.highlight != null && (page.value - 1) * pageSize.value + index + 1 <= props.highlight
}

/** Tied results share the rank shown on their first row. */
function rank(index: number) {
  const previous = rows.value[index - 1]
  if (previous && previous.result === rows.value[index]!.result) return null
  return (page.value - 1) * pageSize.value + index + 1
}

async function load() {
  const request = ++generation
  loading.value = true
  error.value = false
  try {
    const data =
      'savedLink' in props.query
        ? await getSavedStatistics(props.query.savedLink, page.value)
        : await getStatistics({ ...props.query, page: page.value })
    if (request !== generation) return
    rows.value = data.results
    count.value = data.count
    pageSize.value = data.limit
  } catch {
    if (request !== generation) return
    rows.value = []
    error.value = true
  } finally {
    if (request === generation) loading.value = false
  }
}

function changePage(step: number) {
  page.value += step
  void load()
}

watch(
  [() => props.query, locale],
  () => {
    page.value = 1
    void load()
  },
  { immediate: true },
)
onUnmounted(() => {
  generation++
})
</script>

<style scoped>
.statistics-table {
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
.highlighted-row {
  background-color: rgb(25 118 210 / 12%);
}
.highlighted-row:hover {
  background-color: rgb(25 118 210 / 20%);
}
:global(body.body--dark .statistics-table tr.highlighted-row) {
  background-color: rgb(144 202 249 / 16%);
}
:global(body.body--dark .statistics-table tr.highlighted-row:hover) {
  background-color: rgb(144 202 249 / 24%);
}
ul {
  margin: 0;
  padding-left: 1.25rem;
}
</style>
