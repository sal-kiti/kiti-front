<template>
  <q-banner v-if="error" class="text-negative q-mb-md">{{ $t('error_loading') }}</q-banner>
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
        <ul :aria-label="$t('competition.title', 2)">
          <li v-for="competition in props.row.competitions" :key="competition.id">
            {{ competition.type }}
          </li>
        </ul>
      </td>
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
          <q-icon name="search" />
        </template>
      </q-input>
    </template>
  </q-table>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { QTableProps, QTableColumn } from 'quasar'

import EventDateRange from '@/components/EventDateRange.vue'
import eventsAPI from '@/services/kiti/events'
import type { components } from '@/services/kiti/schema'

const { t } = useI18n()
const router = useRouter()
type Event = components['schemas']['Event']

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
])
const rows = ref<Event[]>([])
const tableRef = ref<{ requestServerInteraction: () => void } | null>(null)
const filter = ref('')
const error = ref(false)
const loading = ref(false)
const pagination = ref<NonNullable<QTableProps['pagination']>>({
  sortBy: null,
  descending: false,
  page: 1,
  rowsPerPage: 10,
  rowsNumber: 0,
})

const getQueryParams = () => {
  return {
    limit: pagination.value.rowsPerPage ?? 10,
    page: pagination.value.page ?? 1,
    search: filter.value,
  }
}

const getEvents = async (props?: { pagination: QTableProps['pagination'] }) => {
  if (props?.pagination) {
    pagination.value = { ...pagination.value, ...props.pagination }
  }

  loading.value = true
  error.value = false
  try {
    const response = await eventsAPI.getEvents(getQueryParams())
    rows.value = response.results
    pagination.value.rowsNumber = response.count
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  tableRef.value?.requestServerInteraction()
})

function onRowClick(_event: unknown, row: Event) {
  void router.push({ name: 'event-details', params: { id: row.id } })
}
</script>

<style scoped>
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
