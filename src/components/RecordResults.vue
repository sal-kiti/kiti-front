<template>
  <section aria-labelledby="record-results-heading" :aria-busy="loading || busy">
    <h2 id="record-results-heading">{{ $t('record_page.results') }}</h2>
    <q-banner v-if="actionError" class="text-negative q-mb-md" role="alert">
      {{ $t('record_page.action_error') }}
    </q-banner>
    <p v-if="busy" aria-live="polite" aria-atomic="true">{{ $t('record_page.saving') }}</p>
    <p v-if="loading" aria-live="polite" aria-atomic="true">{{ $t('record_page.loading') }}</p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t('error_loading') }}
      <template #action><q-btn flat :label="$t('retry')" @click="load" /></template>
    </q-banner>
    <p v-else-if="groups.length === 0" aria-live="polite" aria-atomic="true">
      {{ $t('record_page.empty') }}
    </p>
    <template v-else>
      <p aria-live="polite" aria-atomic="true">
        {{ $t('record_page.count', { count: rows.length }) }}
      </p>
      <section
        v-for="group in groups"
        :key="group.type"
        class="record-table"
        :aria-labelledby="`record-table-${group.type}`"
      >
        <h3 :id="`record-table-${group.type}`">{{ group.name }}</h3>
        <table>
          <caption class="visually-hidden">
            {{
              group.name
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col" :aria-sort="sortAria('category')">
                <button type="button" class="sort-button" @click="sortBy('category')">
                  {{ $t('stats.category') }}
                  <q-icon :name="sortIcon('category')" aria-hidden="true" />
                </button>
              </th>
              <th scope="col" :aria-sort="sortAria('result')">
                <button type="button" class="sort-button" @click="sortBy('result')">
                  {{ $t('stats.result') }}
                  <q-icon :name="sortIcon('result')" aria-hidden="true" />
                </button>
              </th>
              <th scope="col" :aria-sort="sortAria('approved')">
                <button type="button" class="sort-button" @click="sortBy('approved')">
                  {{ $t('record_page.status') }}
                  <q-icon :name="sortIcon('approved')" aria-hidden="true" />
                </button>
              </th>
              <th v-if="!query.level" scope="col" :aria-sort="sortAria('level')">
                <button type="button" class="sort-button" @click="sortBy('level')">
                  {{ $t('record_page.level') }}
                  <q-icon :name="sortIcon('level')" aria-hidden="true" />
                </button>
              </th>
              <th scope="col">{{ $t('stats.athlete') }}</th>
              <th scope="col" class="gt-sm">{{ $t('stats.club') }}</th>
              <th scope="col" class="gt-md">{{ $t('competition.title', 1) }}</th>
              <th scope="col" class="gt-md" :aria-sort="sortAria('date')">
                <button type="button" class="sort-button" @click="sortBy('date')">
                  {{ $t('date') }}
                  <q-icon :name="sortIcon('date')" aria-hidden="true" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in sortedRows(group.rows)" :key="row.id">
              <td>
                <router-link
                  class="internal-link"
                  :to="{
                    name: 'competition-details',
                    params: { id: row.result.competition.id },
                  }"
                >
                  {{ recordCategory(row) }}
                </router-link>
              </td>
              <td>{{ recordValue(row) }}</td>
              <td>
                {{ status(row) }}
                <div v-if="canManage(row)" class="record-actions">
                  <q-btn
                    v-if="!row.historical"
                    outline
                    no-caps
                    :label="
                      $t(row.approved ? 'record_page.cancel_approval' : 'record_page.approve')
                    "
                    :aria-label="
                      actionLabel(
                        row,
                        row.approved ? 'record_page.cancel_approval' : 'record_page.approve',
                      )
                    "
                    :disable="busy"
                    @click="changeStatus(row, { approved: !row.approved })"
                  />
                  <q-btn
                    v-if="row.historical || row.approved"
                    outline
                    no-caps
                    :label="
                      $t(
                        row.historical
                          ? 'record_page.cancel_historical'
                          : 'record_page.set_historical',
                      )
                    "
                    :aria-label="
                      actionLabel(
                        row,
                        row.historical
                          ? 'record_page.cancel_historical'
                          : 'record_page.set_historical',
                      )
                    "
                    :disable="busy"
                    @click="changeStatus(row, { historical: !row.historical })"
                  />
                  <q-btn
                    v-if="!row.historical && !row.approved"
                    outline
                    no-caps
                    color="negative"
                    :label="$t('record_page.delete')"
                    :aria-label="actionLabel(row, 'record_page.delete')"
                    :disable="busy"
                    @click="deletingRow = row"
                  />
                </div>
                <q-btn
                  v-if="canAdmin"
                  class="q-mt-xs"
                  outline
                  no-caps
                  :href="adminUrl(row.id)"
                  :label="$t('athlete_page.admin')"
                  :aria-label="actionLabel(row, 'athlete_page.admin')"
                  @click.stop
                />
              </td>
              <td v-if="!query.level">{{ row.level }}</td>
              <td>
                <router-link
                  v-if="row.result.athlete"
                  class="internal-link"
                  :to="{ name: 'athlete-details', params: { id: row.result.athlete.id } }"
                  @click.stop
                >
                  {{ row.result.first_name }} {{ row.result.last_name }}
                </router-link>
                <template v-else>
                  {{ $t('stats.team') }}: {{ row.result.last_name }}
                  <ul v-if="row.result.team_members.length">
                    <li v-for="member in row.result.team_members" :key="member.id">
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
              <td class="gt-sm">{{ row.result.organization }}</td>
              <td class="gt-md">
                <router-link
                  class="internal-link"
                  :to="{ name: 'competition-details', params: { id: row.result.competition.id } }"
                  @click.stop
                >
                  {{ row.result.competition.name }}
                </router-link>
              </td>
              <td class="gt-md">{{ row.date_start }}</td>
            </tr>
          </tbody>
        </table>
      </section>
    </template>
    <q-dialog v-model="deleteDialog" :persistent="busy">
      <q-card
        role="alertdialog"
        aria-labelledby="delete-record-title"
        aria-describedby="delete-record-description"
      >
        <q-card-section>
          <h2 id="delete-record-title" class="text-h6">{{ $t('record_page.delete_title') }}</h2>
          <p id="delete-record-description">
            {{
              $t('record_page.delete_confirm', {
                category: deletingRow?.category,
                name: recordName(deletingRow),
              })
            }}
          </p>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn
            flat
            :label="$t('record_page.cancel')"
            :disable="busy"
            @click="deleteDialog = false"
          />
          <q-btn
            flat
            color="negative"
            :label="$t('record_page.delete')"
            :loading="busy"
            @click="removeRecord"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </section>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  deleteRecord,
  getRecords,
  updateRecordStatus,
  type RecordQuery,
  type RecordRow,
} from '@/services/kiti/records'
import { useAppStore } from '@/stores/app'
import { normalizeBase } from '@/utils/url'
import { groupByType, recordCategory, recordValue } from '@/utils/records'

const props = defineProps<{ query: RecordQuery }>()
const { locale, t } = useI18n()
const app = useAppStore()
const rows = ref<RecordRow[]>([])
const loading = ref(false)
const error = ref(false)
const actionError = ref(false)
const busy = ref(false)
const deletingRow = ref<RecordRow | null>(null)
const deleteDialog = computed({
  get: () => deletingRow.value !== null,
  set: (value: boolean) => {
    if (!value) deletingRow.value = null
  },
})
const canAdmin = computed(
  () =>
    app.userStatus === 'ready' &&
    app.user.is_authenticated &&
    (app.user.is_staff || app.user.is_superuser) &&
    app.editMode,
)
const groups = computed(() => groupByType(rows.value))
type SortKey = 'category' | 'result' | 'approved' | 'level' | 'date'
const sortKey = ref<SortKey>('category')
const sortDirection = ref<'ascending' | 'descending'>('ascending')
let generation = 0

function sortBy(key: SortKey) {
  if (sortKey.value === key) {
    sortDirection.value = sortDirection.value === 'ascending' ? 'descending' : 'ascending'
    return
  }
  sortKey.value = key
  sortDirection.value = 'ascending'
}

function sortAria(key: SortKey) {
  return sortKey.value === key ? sortDirection.value : 'none'
}

function sortIcon(key: SortKey) {
  if (sortKey.value !== key) return 'unfold_more'
  return sortDirection.value === 'ascending' ? 'arrow_upward' : 'arrow_downward'
}

function textSortValue(row: RecordRow, key: Exclude<SortKey, 'approved' | 'result'>) {
  if (key === 'category') return row.category
  if (key === 'level') return row.level
  return row.date_start
}

function sortedRows(groupRows: RecordRow[]) {
  const direction = sortDirection.value === 'ascending' ? 1 : -1
  return groupRows.toSorted((left, right) => {
    const key = sortKey.value
    let comparison: number
    if (key === 'approved') {
      comparison = Number(left.approved) - Number(right.approved)
    } else if (key === 'result') {
      const leftValue = Number(left.partial_result?.value ?? left.result.result)
      const rightValue = Number(right.partial_result?.value ?? right.result.result)
      comparison =
        Number.isFinite(leftValue) && Number.isFinite(rightValue)
          ? leftValue - rightValue
          : String(left.partial_result?.value ?? left.result.result).localeCompare(
              String(right.partial_result?.value ?? right.result.result),
            )
    } else {
      const leftValue = textSortValue(left, key)
      const rightValue = textSortValue(right, key)
      comparison = String(leftValue).localeCompare(String(rightValue), undefined, {
        numeric: true,
        sensitivity: 'base',
      })
    }
    return comparison * direction
  })
}

function canManage(row: RecordRow) {
  return (
    app.userStatus === 'ready' &&
    app.user.is_authenticated &&
    app.editMode &&
    (app.user.is_staff || app.user.is_superuser || row.permissions?.update === true)
  )
}

function recordName(row: RecordRow | null) {
  return row ? [row.result.first_name, row.result.last_name].filter(Boolean).join(' ') : ''
}

function actionLabel(row: RecordRow, key: string) {
  return `${t(key)}: ${row.level}, ${recordCategory(row)}, ${recordName(row)}, ${row.result.competition.type_info.name}`
}

function adminUrl(id: number) {
  let base = normalizeBase(import.meta.env.VITE_APP_ADMIN_URL || '/admin')
  while (base.endsWith('/')) base = base.slice(0, -1)
  return `${base}/results/record/${id}/change/`
}

async function changeStatus(row: RecordRow, status: { approved?: boolean; historical?: boolean }) {
  if (!canManage(row) || busy.value || loading.value || !rows.value.includes(row)) return
  busy.value = true
  actionError.value = false
  try {
    await updateRecordStatus(row.id, status)
    await load()
  } catch {
    actionError.value = true
  } finally {
    busy.value = false
  }
}

async function removeRecord() {
  const row = deletingRow.value
  if (
    !row ||
    !canManage(row) ||
    row.approved ||
    row.historical ||
    busy.value ||
    loading.value ||
    !rows.value.includes(row)
  )
    return
  busy.value = true
  actionError.value = false
  try {
    await deleteRecord(row.id)
    deletingRow.value = null
    await load()
  } catch {
    deletingRow.value = null
    actionError.value = true
  } finally {
    busy.value = false
  }
}

function status(row: RecordRow) {
  if (row.historical) return t('record_page.historical')
  return row.approved ? t('record_page.approved') : t('record_page.preliminary')
}

async function load() {
  const request = ++generation
  loading.value = true
  error.value = false
  try {
    const data = await getRecords(props.query)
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

watch([() => props.query, locale], () => void load(), { immediate: true })
onUnmounted(() => {
  generation++
})
</script>

<style scoped>
.record-table {
  overflow-x: auto;
  margin-bottom: 1.5rem;
}
.record-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  margin-top: 0.25rem;
}
.sort-button {
  border: 0;
  padding: 0;
  color: inherit;
  background: transparent;
  font: inherit;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}
.sort-button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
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
ul {
  margin: 0;
  padding-left: 1.25rem;
}
</style>
