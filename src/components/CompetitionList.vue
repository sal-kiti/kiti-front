<template>
  <div :aria-busy="loading">
    <p v-if="loading" aria-live="polite" aria-atomic="true">{{ $t('competition.loading') }}</p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t('error_loading') }}
      <template #action>
        <q-btn flat :label="$t('retry')" @click="loadCompetitions" />
      </template>
    </q-banner>
    <p v-else-if="competitions.length === 0" aria-live="polite" aria-atomic="true">
      {{ $t('competition.empty') }}
    </p>
    <q-table
      v-else
      flat
      :rows="competitions"
      :columns="columns"
      row-key="id"
      :pagination="{ rowsPerPage: 0 }"
      hide-bottom
      class="hide-side-borders competition-table"
      @row-click="onRowClick"
    >
      <template #body-cell-date="data">
        <td class="gt-xs align-top wrap-text">
          <EventDateRange :start="data.row.date_start" :end="data.row.date_end" />
        </td>
      </template>
      <template #body-cell-type="data">
        <td class="align-top wrap-text competition-type">
          <div class="lt-sm competition-mobile-date">
            <span class="visually-hidden">{{ $t('date') }}: </span>
            <EventDateRange :start="data.row.date_start" :end="data.row.date_end" />
          </div>
          <router-link
            class="competition-link"
            :to="{ name: 'competition-details', params: { id: data.row.id } }"
            @click.stop
            >{{ data.row.type_info.name }}</router-link
          >
          <div class="lt-sm competition-mobile-level">
            <span>{{ $t('competition.level') }}: </span>{{ data.row.level_info.name }}
          </div>
        </td>
      </template>
    </q-table>
    <div v-if="count > pageSize" class="row q-gutter-sm q-mb-md">
      <q-btn
        flat
        :label="$t('competition.previous')"
        :disable="loading || page === 1"
        @click="changePage(-1)"
      />
      <span class="self-center" aria-live="polite" aria-atomic="true">{{
        $t('competition.page', { page, total: Math.ceil(count / pageSize) })
      }}</span>
      <q-btn
        flat
        :label="$t('competition.next')"
        :disable="loading || page * pageSize >= count"
        @click="changePage(1)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { QTableColumn } from 'quasar'
import type { components } from '@/services/kiti/schema'
import { getCompetitions } from '@/services/kiti/competitions'
import EventDateRange from '@/components/EventDateRange.vue'
import { useRowLink } from '@/composables/useRowLink'

const props = defineProps<{ eventId: number; revision: number }>()
const { t, locale } = useI18n()
const { openRowLink } = useRowLink()
type Competition = components['schemas']['Competition']
const pageSize = 100
const page = ref(1)
const count = ref(0)
const loading = ref(false)
const error = ref(false)
const competitions = ref<Competition[]>([])
let latestRequest = 0

const columns = computed<QTableColumn[]>(() => [
  {
    name: 'date',
    label: t('date'),
    field: 'date_start',
    align: 'left',
    headerClasses: 'gt-xs',
  },
  {
    name: 'type',
    label: t('competition.type'),
    field: (row: Competition) => row.type_info.name,
    align: 'left',
    classes: 'wrap-text align-top',
  },
  {
    name: 'level',
    label: t('competition.level'),
    field: (row: Competition) => row.level_info.name,
    align: 'left',
    classes: 'gt-xs wrap-text align-top competition-level',
    headerClasses: 'gt-xs',
  },
])

async function loadCompetitions() {
  const request = ++latestRequest
  loading.value = true
  error.value = false
  try {
    const result = await getCompetitions({
      event: props.eventId,
      limit: pageSize,
      page: page.value,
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

function changePage(direction: -1 | 1) {
  page.value += direction
  void loadCompetitions()
}

function onRowClick(event: Event, row: Competition) {
  openRowLink(event, { name: 'competition-details', params: { id: row.id } })
}

watch(
  () => [props.eventId, props.revision],
  () => {
    page.value = 1
    count.value = 0
    competitions.value = []
    void loadCompetitions()
  },
  { immediate: true },
)
watch(locale, () => void loadCompetitions(), { flush: 'sync' })
onUnmounted(() => {
  latestRequest++
})
</script>

<style scoped>
.competition-table :deep(table) {
  table-layout: fixed;
  width: 100%;
}

.competition-type,
.competition-table :deep(.competition-level) {
  overflow-wrap: anywhere;
}

.competition-link {
  color: inherit;
}

.competition-mobile-date,
.competition-mobile-level {
  margin-bottom: 0.25rem;
}
</style>
