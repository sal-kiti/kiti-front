<template>
  <section
    aria-labelledby="results-heading"
    :aria-busy="loading || bulkUpdating || updatingIds.length > 0"
  >
    <div class="bg-secondary q-mb-md">
      <h2 id="results-heading" class="heading-background">{{ $t('results.title') }}</h2>
    </div>
    <p v-if="loading" aria-live="polite" aria-atomic="true">{{ $t('results.loading') }}</p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t(error === 'layout' ? 'results.layout_error' : 'results.error') }}
      <template #action><q-btn flat :label="$t('retry')" @click="loadResults" /></template>
    </q-banner>
    <template v-else>
      <q-banner v-if="actionError" class="text-negative q-mb-md" role="alert">
        {{ $t('results.action_error') }}
      </q-banner>
      <p v-if="bulkUpdating || updatingIds.length > 0" aria-live="polite" aria-atomic="true">
        {{ $t('results.updating') }}
      </p>
      <q-btn
        v-if="canExport"
        outline
        no-caps
        class="q-mb-md"
        :label="$t('results.media_results')"
        :disable="loading || results.length === 0"
        @click="exportMediaResults"
      />
      <p v-if="displayGroups.length === 0" aria-live="polite" aria-atomic="true">
        {{ $t('results.empty') }}
      </p>
      <template v-else>
        <p>{{ $t('results.layout_notice') }}</p>
        <div v-if="canModifyResults" class="row q-gutter-sm q-mb-md">
          <q-btn
            v-if="canApprove && approvalCandidates.length"
            outline
            :label="$t('results.approve_all')"
            :disable="bulkUpdating || updatingIds.length > 0"
            @click="updateAll(approvalCandidates, 'approved', true)"
          />
          <q-btn
            v-if="canPublish && publishCandidates.length"
            outline
            :label="$t('results.publish_all')"
            :disable="bulkUpdating || updatingIds.length > 0"
            @click="updateAll(publishCandidates, 'public', true)"
          />
        </div>
        <section v-for="group in displayGroups" :key="group.name">
          <h3>{{ group.name || $t('results.no_category') }}</h3>
          <div v-for="block in group.blocks" :key="block.id" class="results-table">
            <table>
              <thead>
                <tr>
                  <th
                    v-for="column in block.columns"
                    :key="column.id"
                    scope="col"
                    :class="columnClass(column)"
                    :aria-sort="
                      sortState(group.name, block.id, block.sortKey).key === column.name
                        ? sortState(group.name, block.id, block.sortKey).descending
                          ? 'descending'
                          : 'ascending'
                        : 'none'
                    "
                  >
                    <button
                      type="button"
                      class="sort-button"
                      @click="toggleSort(group.name, block.id, block.sortKey, column.name)"
                    >
                      {{ columnLabel(column) }}
                      <q-icon
                        :name="
                          sortState(group.name, block.id, block.sortKey).key === column.name
                            ? sortState(group.name, block.id, block.sortKey).descending
                              ? 'arrow_downward'
                              : 'arrow_upward'
                            : 'unfold_more'
                        "
                        aria-hidden="true"
                      />
                    </button>
                  </th>
                  <th v-if="!block.columns.some((column) => column.name === 'detail')" scope="col">
                    {{ $t('results.details') }}
                  </th>
                  <th v-if="canModifyResults" scope="col">{{ $t('results.actions') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="result in block.results"
                  :key="result.id"
                  class="result-row"
                  tabindex="0"
                  @click="selected = result"
                  @keydown.enter.self="selected = result"
                  @keydown.space.self.prevent="selected = result"
                >
                  <td v-for="column in block.columns" :key="column.id" :class="columnClass(column)">
                    <template v-if="column.name === 'athlete'">
                      <span v-if="result.team">{{ $t('results.team') }}: </span
                      ><router-link
                        v-if="result.athlete && !result.team"
                        :to="{ name: 'athlete-details', params: { id: result.athlete.id } }"
                        class="internal-link"
                        @click.stop
                      >
                        {{ result.first_name }} {{ result.last_name }}
                      </router-link>
                      <template v-else>{{ result.first_name }} {{ result.last_name }}</template>
                      <ul v-if="result.team && result.team_members.length">
                        <li v-for="member in result.team_members" :key="member.id">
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
                    <template v-else-if="column.name === 'info'">
                      {{ result.info }} {{ formatRecords(result) }}
                      <span v-if="result.approved === false"
                        >({{ $t('results.unconfirmed') }})</span
                      >
                    </template>
                    <q-btn
                      v-else-if="column.name === 'detail'"
                      flat
                      dense
                      no-caps
                      color="primary"
                      class="details-link"
                      :label="$t('results.details')"
                      :aria-label="`${$t('results.details')}: ${resultTitle(result, $t('results.team'))}`"
                      @click.stop="selected = result"
                    />
                    <template v-else-if="column.name === 'pos'">
                      <div>{{ $t('results.kneeling') }}</div>
                      <div>{{ $t('results.prone') }}</div>
                      <div>{{ $t('results.standing') }}</div>
                    </template>
                    <template v-else>{{ cellValue(result, column.name) }}</template>
                    <div
                      v-for="extra in block.extra.filter((field) => field.col === column.col)"
                      :key="extra.id"
                    >
                      {{ cellValue(result, extra.name) }}
                    </div>
                  </td>
                  <td v-if="!block.columns.some((column) => column.name === 'detail')">
                    <q-btn
                      flat
                      dense
                      no-caps
                      color="primary"
                      :label="$t('results.details')"
                      :aria-label="`${$t('results.details')}: ${resultTitle(result, $t('results.team'))}`"
                      @click.stop="selected = result"
                    />
                  </td>
                  <td v-if="canModifyResults" class="result-actions">
                    <q-btn
                      v-if="canEditResults && (!result.approved || canApprove)"
                      flat
                      dense
                      :label="$t('result_edit.edit')"
                      :aria-label="
                        $t('result_edit.edit_for', {
                          name: resultTitle(result, $t('results.team')),
                        })
                      "
                      :to="{ name: 'result-edit', params: { id: result.id } }"
                      @click.stop
                    />
                    <q-btn
                      v-if="canApprove && (result.approved || result.public)"
                      flat
                      dense
                      :label="$t(result.approved ? 'results.cancel_approval' : 'results.approve')"
                      :aria-label="
                        $t(
                          result.approved ? 'results.cancel_approval_for' : 'results.approve_for',
                          { name: resultTitle(result, $t('results.team')) },
                        )
                      "
                      :disable="updatingIds.includes(result.id) || bulkUpdating"
                      @click.stop="updateResult(result, 'approved', !result.approved)"
                    />
                    <q-btn
                      v-if="canPublish && !result.approved"
                      flat
                      dense
                      :label="$t(result.public ? 'results.unpublish' : 'results.publish')"
                      :aria-label="
                        $t(result.public ? 'results.unpublish_for' : 'results.publish_for', {
                          name: resultTitle(result, $t('results.team')),
                        })
                      "
                      :disable="updatingIds.includes(result.id) || bulkUpdating"
                      @click.stop="updateResult(result, 'public', !result.public)"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </template>
    </template>
    <CompetitionResultDetail
      :result="selected"
      :sections="detailSections"
      @close="selected = null"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  getCompetitionResults,
  patchResultStatus,
  type CompetitionResult,
  type ResultStatusPatch,
} from '@/services/kiti/results'
import { getCompetitionLayout } from '@/services/kiti/competitions'
import type { components } from '@/services/kiti/schema'
import { useAppStore } from '@/stores/app'
import {
  formatRecords,
  formatResult,
  mediaResults,
  partialValue,
  resultTitle,
} from '@/utils/results'
import CompetitionResultDetail from '@/components/CompetitionResultDetail.vue'

const props = withDefaults(
  defineProps<{
    competitionId: number
    layoutType: number
    competitionName?: string
    sportId?: number | null
    organizationId?: number | null
    competitionLocked?: boolean
    areaCompetition?: boolean
    canUpdate?: boolean
  }>(),
  {
    sportId: null,
    competitionName: '',
    organizationId: null,
    competitionLocked: false,
    areaCompetition: false,
    canUpdate: false,
  },
)
const { locale, t } = useI18n()
const app = useAppStore()
const results = ref<CompetitionResult[]>([])
const loading = ref(false)
const error = ref<'results' | 'layout' | null>(null)
const actionError = ref(false)
const updatingIds = ref<number[]>([])
const bulkUpdating = ref(false)
type Layout = components['schemas']['CompetitionLayout']
const layout = ref<Layout[]>([])
let generation = 0

const isStaff = computed(
  () =>
    app.userStatus === 'ready' &&
    app.user.is_authenticated &&
    (app.user.is_staff || app.user.is_superuser),
)
const canExport = computed(() => app.userStatus === 'ready' && app.user.is_authenticated)
const isAreaManager = computed(
  () =>
    props.areaCompetition &&
    props.organizationId !== null &&
    props.organizationId !== undefined &&
    (app.user.area_manager?.includes(props.organizationId) ?? false),
)
const isSportManager = computed(
  () => props.sportId != null && (app.user.sport_manager?.includes(props.sportId) ?? false),
)
const canApprove = computed(
  () =>
    app.userStatus === 'ready' &&
    app.user.is_authenticated &&
    app.editMode &&
    (isStaff.value ||
      (!props.competitionLocked && isAreaManager.value) ||
      (!props.competitionLocked && isSportManager.value)),
)
const canPublish = computed(
  () =>
    app.userStatus === 'ready' &&
    app.user.is_authenticated &&
    app.editMode &&
    props.canUpdate &&
    (isStaff.value || !props.competitionLocked),
)
const canEditResults = computed(
  () =>
    app.userStatus === 'ready' &&
    app.user.is_authenticated &&
    app.editMode &&
    props.canUpdate &&
    (isStaff.value || !props.competitionLocked),
)
const canModifyResults = computed(() => canApprove.value || canPublish.value)
const approvalCandidates = computed(() =>
  results.value.filter(
    (result) =>
      result.approved === false &&
      result.public === true &&
      result.athlete?.organization_info.external === false,
  ),
)
const publishCandidates = computed(() =>
  results.value.filter((result) => result.approved === false && result.public === false),
)

const defaultLayout: Layout[] = [
  { id: -1, type: 0, label: '', name: 'nolimit', block: 0, row: 1, col: 0, permissions: {} },
  ...['position', 'athlete', 'organization', 'result', 'info'].map((name, index) => ({
    id: -index - 2,
    type: 0,
    label: name === 'position' ? '#' : '',
    name,
    block: 1,
    row: 1,
    col: index + 1,
    permissions: {},
  })),
]

const groups = computed(() => {
  const grouped = new Map<string, CompetitionResult[]>()
  for (const result of results.value) {
    const category = (result.elimination_category || result.category || '').split('(')[0]!.trim()
    const items = grouped.get(category) ?? []
    items.push(result)
    grouped.set(category, items)
  }
  return [...grouped].map(([name, items]) => ({
    name,
    results: items.toSorted(
      (a, b) =>
        Number(!!a.team) - Number(!!b.team) || (a.position ?? Infinity) - (b.position ?? Infinity),
    ),
  }))
})

function cellValue(result: CompetitionResult, name: string): string | number {
  if (name.includes('-')) return partialValue(result, name)
  switch (name) {
    case 'position':
      return result.position ? result.position % 100000 : ''
    case 'position_pre':
      return result.position_pre ?? ''
    case 'athlete':
      return `${result.first_name} ${result.last_name}`.trim()
    case 'organization':
      return result.organization ?? ''
    case 'result':
      return formatResult(result)
    case 'info':
      return result.info ?? ''
    case 'showcat':
      return result.elimination_category && result.elimination_category !== result.category
        ? (result.category ?? '')
        : ''
    case 'wtype':
      return result.category?.split('(')[1]?.split(')')[0]?.trim() ?? ''
    case 'empty':
      return ''
    default: {
      const partial = result.partial.find((item) => item.type.abbreviation === name)
      if (partial) return partialValue(result, `${name}-${partial.order}`)
      const value: unknown = Reflect.get(result, name)
      return typeof value === 'string' || typeof value === 'number' ? value : ''
    }
  }
}

function columnLabel(column: Layout) {
  const labels: Record<string, string> = {
    athlete: 'results.athlete',
    organization: 'results.club',
    result: 'results.result',
    pos: 'results.position',
    info: 'results.info',
    detail: 'results.details',
  }
  return labels[column.name] ? t(labels[column.name]!) : column.label
}

function columnClass(column: Layout) {
  const breakpoint = column.hide || column.show
  return breakpoint ? `from-${breakpoint}` : undefined
}

interface SortState {
  key: string
  descending: boolean
}

const sortStates = ref<Record<string, SortState>>({})

function sortKey(groupName: string, blockId: number) {
  return `${groupName}:${blockId}`
}

function sortState(groupName: string, blockId: number, defaultKey: string): SortState {
  return (
    sortStates.value[sortKey(groupName, blockId)] ?? {
      key: defaultKey,
      descending: false,
    }
  )
}

function toggleSort(groupName: string, blockId: number, defaultKey: string, key: string) {
  const stateKey = sortKey(groupName, blockId)
  const current = sortState(groupName, blockId, defaultKey)
  sortStates.value[stateKey] = {
    key,
    descending: current.key === key ? !current.descending : false,
  }
}

function compareCellValues(left: string | number, right: string | number, descending: boolean) {
  const leftEmpty = left === ''
  const rightEmpty = right === ''
  if (leftEmpty && rightEmpty) return 0
  if (leftEmpty) return 1
  if (rightEmpty) return -1
  const leftNumber = typeof left === 'number' ? left : Number(left.replace(',', '.'))
  const rightNumber = typeof right === 'number' ? right : Number(right.replace(',', '.'))
  const comparison =
    Number.isFinite(leftNumber) && Number.isFinite(rightNumber)
      ? leftNumber - rightNumber
      : new Intl.Collator(locale.value, { numeric: true, sensitivity: 'base' }).compare(
          String(left),
          String(right),
        )
  return comparison * (descending ? -1 : 1)
}

function blocksForGroup(items: CompetitionResult[], groupName: string) {
  const fields = layout.value.length ? layout.value : defaultLayout
  const blocks = fields.filter((field) => field.block === 0)
  return blocks.flatMap((block, index) => {
    if (
      block.name !== 'nolimit' &&
      !items.some((item) => item.partial.some((p) => p.type.abbreviation.includes(block.name)))
    )
      return []
    const positionKey = positionKeyForBlock(block, blocks.length, props.sportId)
    const position = (item: CompetitionResult) => {
      if (positionKey === 'position' || positionKey === 'position_pre') {
        const value = item[positionKey]
        if (value == null || props.sportId !== 6 || positionKey !== 'position') return value
        const classes: Record<string, number> = { Int: 1, Master: 2, A: 3, B: 4 }
        return value + (classes[partialValue(item, 'luokitus-1')] ?? 0) * 100000
      }
      const value = partialValue(item, positionKey).replace(',', '.')
      const numeric = Number(value)
      return value && Number.isFinite(numeric) ? numeric : null
    }
    const sorted = items.toSorted((a, b) => {
      const left = position(a)
      const right = position(b)
      return (left ?? Infinity) - (right ?? Infinity)
    })
    const rows =
      block.col > 0
        ? sorted
            .filter(
              (item) =>
                !['DNS', 'DNF', 'DSQ'].includes(item.result_code ?? '') &&
                (position(item) ?? 0) > 0,
            )
            .slice(0, block.col)
        : sorted
    const state = sortStates.value[sortKey(groupName, block.id)]
    if (state) {
      rows.sort((a, b) => {
        const comparison = compareCellValues(
          cellValue(a, state.key),
          cellValue(b, state.key),
          state.descending,
        )
        return comparison || (a.position ?? Infinity) - (b.position ?? Infinity)
      })
    }
    if (rows.length === 0) return []
    const blockFields = fields.filter((field) => field.block === index + 1)
    const columns = blockFields.filter(
      (field) =>
        field.row === 1 &&
        (!field.name.includes('-') ||
          rows.some((item) =>
            item.partial.some((p) => `${p.type.abbreviation}-${p.order}` === field.name),
          )) &&
        (field.name !== 'pos' ||
          rows.some((item) => item.partial.some((p) => /^(kneel|ksum)/.test(p.type.abbreviation)))),
    )
    const extra = blockFields
      .filter((field) => field.row > 1 && field.name.includes('-'))
      .toSorted((a, b) => a.row - b.row)
    if (
      rows.some((item) => item.elimination_category && item.elimination_category !== item.category)
    ) {
      columns.splice(1, 0, {
        id: -100000 - index,
        type: props.layoutType,
        label: '',
        name: 'showcat',
        block: index + 1,
        row: 1,
        col: -1,
        permissions: {},
      })
    }
    return [{ id: block.id, columns, extra, results: rows, sortKey: positionKey }]
  })
}

const selected = ref<CompetitionResult | null>(null)

const detailSections = computed(() => {
  const fields = layout.value.length ? layout.value : defaultLayout
  return fields
    .filter((field) => field.block === 0)
    .map((block, index) => ({
      label: block.label,
      rows: fields
        .filter((field) => field.block === index + 1 && field.order)
        .toSorted((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    }))
    .filter((section) => section.rows.length > 0)
})

const displayGroups = computed(() =>
  groups.value
    .map((group) => ({
      name: group.name,
      blocks: blocksForGroup(group.results, group.name),
    }))
    .filter((group) => group.blocks.length > 0),
)

function exportMediaResults() {
  const text = mediaResults(
    results.value,
    props.competitionName,
    props.sportId,
    t('results.category'),
  )
  const blobUrl = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  const safeName = props.competitionName.replace(/[\\/:*?"<>|]/g, '-')
  link.href = blobUrl
  link.download = `${safeName || 'results'}.txt`
  link.click()
  URL.revokeObjectURL(blobUrl)
}

async function loadResults() {
  const request = ++generation
  loading.value = true
  error.value = null
  actionError.value = false
  try {
    const [data, layoutData] = await Promise.allSettled([
      getCompetitionResults(props.competitionId),
      getCompetitionLayout(props.layoutType),
    ])
    if (request !== generation) return
    if (data.status === 'rejected') error.value = 'results'
    else if (layoutData.status === 'rejected') error.value = 'layout'
    else if (
      layoutData.value.length &&
      (!layoutData.value.some((field) => field.block === 0) ||
        !layoutData.value.some((field) => field.block === 1 && field.row === 1))
    ) {
      error.value = 'layout'
    } else {
      results.value = data.value
      layout.value = layoutData.value
    }
  } finally {
    if (request === generation) loading.value = false
  }
}

function positionKeyForBlock(block: Layout, blockCount: number, sportId: number | null) {
  if (sportId === 5 || sportId === 9 || (block.label === 'preliminary' && blockCount > 1)) {
    return 'position_pre'
  }
  if (block.label === 'preliminary' || block.label === 'final' || !block.label) {
    return 'position'
  }
  return block.label
}

async function updateResult(
  result: CompetitionResult,
  field: keyof ResultStatusPatch,
  value: boolean,
  clearError = true,
) {
  if (
    (!canApprove.value && field === 'approved') ||
    (!canPublish.value && field === 'public') ||
    updatingIds.value.includes(result.id)
  )
    return
  const request = generation
  updatingIds.value = [...updatingIds.value, result.id]
  if (clearError) actionError.value = false
  try {
    const patch: ResultStatusPatch = field === 'approved' ? { approved: value } : { public: value }
    const updated = await patchResultStatus(result.id, patch)
    if (request !== generation) return
    const current = results.value.find((item) => item.id === result.id)
    if (current) {
      if (field === 'approved') current.approved = updated.approved ?? value
      else current.public = updated.public ?? value
    }
  } catch {
    if (request === generation) actionError.value = true
  } finally {
    updatingIds.value = updatingIds.value.filter((id) => id !== result.id)
  }
}

async function updateAll(
  items: CompetitionResult[],
  field: keyof ResultStatusPatch,
  value: boolean,
) {
  if (bulkUpdating.value) return
  bulkUpdating.value = true
  actionError.value = false
  try {
    await Promise.all(items.map((result) => updateResult(result, field, value, false)))
  } finally {
    bulkUpdating.value = false
  }
}

watch(
  [() => props.competitionId, () => props.layoutType, () => app.userStatus, () => app.user, locale],
  () => {
    if (app.userStatus === 'loading') {
      generation++
      results.value = []
      error.value = null
      loading.value = true
    } else {
      void loadResults()
    }
  },
  { immediate: true, flush: 'sync' },
)
onUnmounted(() => {
  generation++
})
</script>

<style scoped>
.result-row {
  cursor: pointer;
}
.result-row:hover {
  background: rgb(128 128 128 / 12%);
}
.result-row:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}
.sort-button {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  border: 0;
  padding: 0;
  color: inherit;
  background: transparent;
  font: inherit;
  font-weight: inherit;
  cursor: pointer;
}
.sort-button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}
.details-link :deep(.q-btn__content) {
  text-decoration: underline;
}
.results-table {
  overflow-x: auto;
}
.results-table + .results-table {
  margin-top: 2rem;
}
.result-actions {
  white-space: nowrap;
}
@media (max-width: 575px) {
  .from-sm {
    display: none;
  }
}
@media (max-width: 767px) {
  .from-md {
    display: none;
  }
}
@media (max-width: 991px) {
  .from-lg {
    display: none;
  }
}
@media (max-width: 1199px) {
  .from-xl {
    display: none;
  }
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
