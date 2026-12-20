<template>
  <q-btn
    v-if="canShowApplied && app.editMode"
    :to="{ name: 'event-create' }"
    outline
    :label="$t('event.create')"
    class="q-mb-md"
  />
  <fieldset class="native-fieldset period-selection">
    <legend class="visually-hidden">{{ $t('event.period') }}</legend>
    <q-btn
      :outline="listFuture"
      :unelevated="!listFuture"
      :color="listFuture ? undefined : 'primary'"
      :label="$t('event.past')"
      :aria-pressed="!listFuture"
      @click="selectPeriod(false)"
    />
    <q-btn
      :outline="!listFuture"
      :unelevated="listFuture"
      :color="listFuture ? 'primary' : undefined"
      :label="$t('event.future')"
      :aria-pressed="listFuture"
      @click="selectPeriod(true)"
    />
    <q-toggle
      v-if="canShowApplied"
      :model-value="includeApplied"
      :label="$t('event.applied')"
      @update:model-value="setIncludeApplied"
    />
  </fieldset>
  <q-banner v-if="error" class="text-negative q-mb-md" role="alert">
    {{ $t('error_loading') }}
    <template #action>
      <q-btn flat :label="$t('retry')" @click="getEvents()" />
    </template>
  </q-banner>
  <div v-if="loading" aria-live="polite" aria-atomic="true">{{ $t('event.loading') }}</div>
  <q-table
    ref="tableRef"
    v-model:pagination="pagination"
    flat
    :title="$t('event.title', 2)"
    :rows="rows"
    :columns="columns"
    row-key="id"
    :loading="loading"
    :filter="filter"
    binary-state-sort
    class="hide-side-borders"
    :aria-busy="loading"
    @request="getEvents"
    @row-click="onRowClick"
  >
    <template #body-cell-date="props">
      <td class="gt-xs align-top wrap-text" style="width: 250px">
        <EventDateRange :start="props.row.date_start" :end="props.row.date_end" />
      </td>
    </template>
    <template #body-cell-name="props">
      <td class="align-top" style="width: 400px">
        <div class="lt-sm wrap-text event-date-mobile">
          <span class="visually-hidden">{{ $t('date') }}: </span>
          <EventDateRange :start="props.row.date_start" :end="props.row.date_end" />
        </div>
        <router-link
          class="wrap-text event-link"
          :to="{ name: 'event-details', params: { id: props.row.id } }"
          @click.stop
          >{{ props.row.name }}</router-link
        >
        <div v-if="includeApplied" class="lt-sm">
          {{ $t('approved') }}: {{ props.row.approved ? $t('yes') : $t('no') }}
        </div>
        <ul :aria-label="$t('competition.title', 2)">
          <li v-for="competition in publicCompetitions(props.row)" :key="competition.id">
            {{ competition.type }}
          </li>
        </ul>
      </td>
    </template>
    <template #no-data>
      <div v-if="!error && !loading" class="q-pa-md" aria-live="polite" aria-atomic="true">
        {{ $t('event.empty') }}
      </div>
    </template>
    <template #top-right>
      <q-input
        v-model="filter"
        borderless
        dense
        debounce="300"
        :placeholder="$t('search')"
        :aria-label="$t('search')"
      >
        <template #append>
          <q-icon :name="matSearch" />
        </template>
      </q-input>
    </template>
  </q-table>
</template>

<script setup lang="ts">
import { matSearch } from '@quasar/extras/material-icons'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { QTableProps, QTableColumn } from 'quasar'

import EventDateRange from '@/components/EventDateRange.vue'
import eventsAPI from '@/services/kiti/events'
import type { components } from '@/services/kiti/schema'
import { useAppStore } from '@/stores/app'
import { useRowLink } from '@/composables/useRowLink'

const { t, locale } = useI18n()
const componentProps = defineProps<{ limit?: number }>()
const { openRowLink } = useRowLink()
const app = useAppStore()
type Event = components['schemas']['Event']

function publicCompetitions(event: Event) {
  return event.competitions.filter((competition) => competition.public === true)
}

const listFuture = ref(false)
const includeApplied = ref(false)
const canShowApplied = computed(() => app.userStatus === 'ready' && app.user.is_authenticated)
const columns = computed<QTableColumn[]>(() => [
  {
    name: 'date',
    label: t('date'),
    field: 'date_start',
    align: 'left',
    headerClasses: 'gt-xs',
    style: 'width: 150px;',
  },
  {
    name: 'name',
    label: t('name'),
    field: 'name',
    align: 'left',
    classes: 'wrap-text',
    style: 'width: 500px;',
  },
  {
    name: 'organization',
    label: t('organizer'),
    field: 'organization_info.abbreviation',
    align: 'left',
    format: (val: string, row: { organization_info: { abbreviation: string } }) =>
      row.organization_info?.abbreviation || '',
    classes: 'gt-sm align-top',
    headerClasses: 'gt-sm',
    style: 'width: 150px;',
  },
  {
    name: 'location',
    label: t('location'),
    field: 'location',
    align: 'left',
    classes: 'gt-md wrap-text align-top',
    headerClasses: 'gt-md',
    style: 'width: 300px;',
  },
  ...(includeApplied.value
    ? [
        {
          name: 'approved',
          label: t('approved'),
          field: 'approved',
          align: 'left' as const,
          format: (value: boolean) => t(value ? 'yes' : 'no'),
          classes: 'gt-xs align-top',
          headerClasses: 'gt-xs',
        },
      ]
    : []),
])
const rows = ref<Event[]>([])
const tableRef = ref<{ requestServerInteraction: () => void } | null>(null)
const filter = ref('')
const error = ref(false)
const loading = ref(false)
let latestRequest = 0
const pagination = ref<NonNullable<QTableProps['pagination']>>({
  sortBy: null,
  descending: false,
  page: 1,
  rowsPerPage: componentProps.limit ?? 25,
  rowsNumber: 0,
})

const getQueryParams = () => {
  const today = new Date().toISOString().slice(0, 10)
  return {
    limit: pagination.value.rowsPerPage ?? 25,
    page: pagination.value.page ?? 1,
    search: filter.value,
    ...(listFuture.value
      ? { start: today, ordering: 'date_start' }
      : { until: today, ordering: '-date_start' }),
    ...(includeApplied.value && canShowApplied.value ? {} : { approved: true }),
  }
}

const getEvents = async (props?: { pagination: QTableProps['pagination'] }) => {
  if (props?.pagination) {
    pagination.value = { ...pagination.value, ...props.pagination }
  }

  const request = ++latestRequest
  loading.value = true
  error.value = false
  try {
    const response = await eventsAPI.getEvents(getQueryParams())
    if (request !== latestRequest) return
    rows.value = response.results
    pagination.value.rowsNumber = response.count
  } catch {
    if (request !== latestRequest) return
    rows.value = []
    pagination.value.rowsNumber = 0
    error.value = true
  } finally {
    if (request === latestRequest) loading.value = false
  }
}

function refreshFilters() {
  pagination.value = { ...pagination.value, page: 1 }
  void getEvents()
}

function selectPeriod(future: boolean) {
  if (listFuture.value === future) return
  listFuture.value = future
  refreshFilters()
}

function setIncludeApplied(value: boolean) {
  if (!canShowApplied.value || includeApplied.value === value) return
  includeApplied.value = value
  if (value) listFuture.value = true
  refreshFilters()
}

watch(canShowApplied, (allowed) => {
  if (!allowed && includeApplied.value) {
    includeApplied.value = false
    refreshFilters()
  }
})

watch(locale, () => void getEvents(), { flush: 'sync' })

onMounted(() => {
  tableRef.value?.requestServerInteraction()
})

onUnmounted(() => {
  latestRequest++
})

function onRowClick(event: globalThis.Event, row: Event) {
  openRowLink(event, { name: 'event-details', params: { id: row.id } })
}
</script>

<style scoped>
.period-selection {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.event-link {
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
