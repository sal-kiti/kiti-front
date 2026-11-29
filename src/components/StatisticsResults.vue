<template>
  <section aria-labelledby="statistics-results-heading" :aria-busy="loading">
    <h2 id="statistics-results-heading">{{ $t('stats.results') }}</h2>
    <p v-if="loading" role="status">{{ $t('stats.loading') }}</p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t('error_loading') }}
      <template #action><q-btn flat :label="$t('retry')" @click="load" /></template>
    </q-banner>
    <p v-else-if="rows.length === 0" role="status">{{ $t('stats.empty') }}</p>
    <template v-else>
      <p role="status">{{ $t('stats.count', { count }) }}</p>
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
            <tr v-for="(row, index) in rows" :key="row.id" class="clickable-row" @click="open(row)">
              <td>{{ rank(index) }}</td>
              <td>
                <router-link
                  v-if="row.athlete"
                  class="internal-link"
                  :to="{ name: 'athlete-details', params: { id: row.athlete.id } }"
                  @click.stop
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
                        @click.stop
                      >
                        {{ member.first_name }} {{ member.last_name }}
                      </router-link>
                    </li>
                  </ul>
                </template>
              </td>
              <td v-if="grouped">{{ row.athlete?.organization_info.abbreviation }}</td>
              <template v-else>
                <td class="gt-sm">{{ row.organization }}</td>
                <td>{{ row.category }}</td>
              </template>
              <td>
                {{ formatDecimal(row.result, row.decimals) }}
                <span v-if="grouped && query.group_results! > 1">
                  ({{ formatDecimal(Number(row.result) / query.group_results!, 3) }})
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
        <span class="self-center" role="status">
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
import { useRouter } from 'vue-router'
import EventDateRange from '@/components/EventDateRange.vue'
import {
  getStatistics,
  type StatisticsQuery,
  type StatisticsResult,
} from '@/services/kiti/statistics'
import { formatDecimal } from '@/utils/results'

const props = defineProps<{ query: StatisticsQuery }>()
const { locale } = useI18n()
const router = useRouter()
const rows = ref<StatisticsResult[]>([])
const count = ref(0)
const page = ref(1)
const loading = ref(false)
const error = ref(false)
const pageSize = computed(() => props.query.limit ?? 25)
const grouped = computed(() => !!props.query.group_results)
let generation = 0

function open(row: StatisticsResult) {
  if (row.competition) {
    void router.push({ name: 'competition-details', params: { id: row.competition.id } })
  } else if (row.athlete) {
    void router.push({ name: 'athlete-details', params: { id: row.athlete.id } })
  }
}

/** Tied results share the rank shown on their first row. */
function rank(index: number) {
  const previous = rows.value[index - 1]
  if (previous && previous.result === rows.value[index]!.result) return ''
  return (page.value - 1) * pageSize.value + index + 1
}

async function load() {
  const request = ++generation
  loading.value = true
  error.value = false
  try {
    const data = await getStatistics({ ...props.query, page: page.value })
    if (request !== generation) return
    rows.value = data.results
    count.value = data.count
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
.clickable-row {
  cursor: pointer;
}
.clickable-row:hover {
  background: rgb(128 128 128 / 12%);
}
ul {
  margin: 0;
  padding-left: 1.25rem;
}
</style>
