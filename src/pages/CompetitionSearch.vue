<template>
  <q-page padding :aria-busy="loading">
    <h1>{{ $t('competition.title', 2) }}</h1>
    <p>{{ $t('competition.search_pending') }}</p>
    <q-banner v-if="unsupported" class="text-negative q-mb-md" role="alert">
      {{ $t('competition.unsupported_query') }}
    </q-banner>
    <q-banner v-if="navigationError" class="text-negative q-mb-md" role="alert">
      {{ $t('error_loading') }}
    </q-banner>
    <form class="search-form" @submit.prevent="submitSearch">
      <q-input v-model="search" :label="$t('competition.search_label')" outlined />
      <q-input
        v-model="start"
        type="date"
        :label="$t('competition.date_start')"
        stack-label
        outlined
      />
      <q-input v-model="end" type="date" :label="$t('competition.date_end')" stack-label outlined />
      <q-checkbox v-model="future" :label="$t('competition.include_future')" />
      <q-btn type="submit" color="primary" :label="$t('search')" />
    </form>
    <p v-if="!searched" role="status">{{ $t('competition.search_prompt') }}</p>
    <p v-else-if="loading" role="status">{{ $t('competition.loading') }}</p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t('error_loading') }}
      <template #action><q-btn flat :label="$t('retry')" @click="loadPage" /></template>
    </q-banner>
    <p v-else-if="competitions.length === 0" role="status">{{ $t('competition.empty') }}</p>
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
      <span class="self-center" role="status">{{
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
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { QTableColumn } from 'quasar'
import EventDateRange from '@/components/EventDateRange.vue'
import { getCompetitions } from '@/services/kiti/competitions'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const pageSize = 25
const search = ref('')
const start = ref('')
const end = ref('')
const future = ref(false)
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

async function loadPage() {
  const request = ++latestRequest
  const query = route.query
  loading.value = true
  error.value = false
  try {
    const result = await getCompetitions({
      limit: pageSize,
      page: page.value,
      ...(typeof query.search === 'string' && query.search ? { search: query.search } : {}),
      ...(typeof query.start === 'string' && query.start ? { start: query.start } : {}),
      ...(typeof query.end === 'string' && query.end ? { end: query.end } : {}),
      ...(query.future === '1' ? {} : { until: new Date().toISOString().slice(0, 10) }),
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
    load: '1',
  }
  if (
    !unsupported.value &&
    route.query.load === '1' &&
    search.value === (route.query.search ?? '') &&
    start.value === (route.query.start ?? '') &&
    end.value === (route.query.end ?? '') &&
    future.value === (route.query.future === '1')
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

function onRowClick(_event: unknown, row: Competition) {
  void router.push({ name: 'competition-details', params: { id: row.id } })
}

watch(
  () => route.query,
  (query) => {
    latestRequest++
    search.value = typeof query.search === 'string' ? query.search : ''
    start.value = typeof query.start === 'string' ? query.start : ''
    end.value = typeof query.end === 'string' ? query.end : ''
    future.value = query.future === '1'
    unsupported.value = ['sport', 'level', 'type'].some((key) => key in query)
    searched.value = query.load === '1' && !unsupported.value
    page.value = 1
    count.value = 0
    competitions.value = []
    error.value = false
    loading.value = false
    if (searched.value) void loadPage()
  },
  { immediate: true, flush: 'sync' },
)
onUnmounted(() => {
  latestRequest++
})
</script>

<style scoped>
.search-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.5rem;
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
