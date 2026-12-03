<template>
  <q-page padding>
    <p v-if="loading" aria-live="polite" aria-atomic="true">{{ $t('info_page.loading') }}</p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t('error_loading') }}
      <template #action><q-btn flat :label="$t('retry')" @click="load" /></template>
    </q-banner>
    <template v-else-if="type">
      <h1>{{ type.name }}</h1>
      <p>
        <router-link
          class="internal-link"
          :to="{ name: 'info-sport', query: { sport: String(type.sport) } }"
        >
          {{ $t('back') }}
        </router-link>
      </p>
      <dl>
        <dt>{{ $t('info_page.abbreviation') }}</dt>
        <dd>{{ type.abbreviation }}</dd>
        <dt>{{ $t('info_page.personal') }}</dt>
        <dd>{{ type.personal ? $t('yes') : $t('no') }}</dd>
        <dt>{{ $t('info_page.team') }}</dt>
        <dd>{{ type.team ? $t('yes') : $t('no') }}</dd>
      </dl>
      <section aria-labelledby="info-layout">
        <h2 id="info-layout">{{ $t('info_page.layout') }}</h2>
        <div v-for="block in blocks" :key="block.id" class="layout-block">
          <h3 v-if="block.title">{{ block.title }}</h3>
          <div class="layout-table">
            <table>
              <caption class="visually-hidden">
                {{
                  block.title || $t('info_page.layout')
                }}
              </caption>
              <thead>
                <tr>
                  <th v-for="column in block.columns" :key="column.id" scope="col">
                    {{ columnLabel(column) }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td v-for="column in block.columns" :key="column.id">
                    <template v-if="column.name === 'pos'">
                      <div>{{ $t('results.kneeling') }}</div>
                      <div>{{ $t('results.prone') }}</div>
                      <div>{{ $t('results.standing') }}</div>
                    </template>
                    <template v-else>{{ column.name }}</template>
                    <div v-for="extra in extras(block, column)" :key="extra.id">
                      {{ extra.name }}
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { getCompetitionLayout } from '@/services/kiti/competitions'
import { getCompetitionType, type CompetitionType } from '@/services/kiti/info'
import type { components } from '@/services/kiti/schema'

type Layout = components['schemas']['CompetitionLayout']

const route = useRoute()
const { locale, t } = useI18n()
const type = ref<CompetitionType | null>(null)
const layout = ref<Layout[]>([])
const loading = ref(false)
const error = ref(false)
let generation = 0

const id = computed(() => Number(route.params.id))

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

const blocks = computed(() => {
  const fields = layout.value.length ? layout.value : defaultLayout
  return fields
    .filter((field) => field.block === 0)
    .map((block, index) => {
      const own = fields.filter((field) => field.block === index + 1)
      return {
        id: block.id,
        title: titleForBlock(block.label),
        columns: own.filter((field) => field.row === 1).sort((a, b) => a.col - b.col),
        extra: own.filter((field) => field.row > 1).sort((a, b) => a.row - b.row),
      }
    })
    .filter((block) => block.columns.length > 0)
})

function titleForBlock(label: string) {
  const lower = label.toLowerCase()
  if (lower.includes('fin')) return t('results.final')
  if (lower.includes('pre')) return t('results.preliminary')
  return label
}

type LayoutBlock = (typeof blocks.value)[number]

function extras(block: LayoutBlock, column: Layout) {
  return block.extra.filter((field) => field.col === column.col)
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

async function load() {
  const request = ++generation
  loading.value = true
  error.value = false
  try {
    const loaded = await getCompetitionType(id.value)
    const items = loaded.layout ? await getCompetitionLayout(loaded.layout) : []
    if (request === generation) {
      type.value = loaded
      layout.value = [...items].sort((a, b) => a.block - b.block || a.row - b.row || a.col - b.col)
    }
  } catch {
    if (request === generation) {
      type.value = null
      layout.value = []
      error.value = true
    }
  } finally {
    if (request === generation) loading.value = false
  }
}

watch([id, locale], load, { immediate: true })
</script>

<style scoped lang="scss">
dt {
  font-weight: bold;
}
dd {
  margin: 0 0 0.5rem;
}
.layout-table {
  overflow-x: auto;
}
.layout-block + .layout-block {
  margin-top: 2rem;
}
table {
  border-collapse: collapse;
  width: 100%;
}
th,
td {
  text-align: left;
  padding: 0.4rem 0.6rem;
  border-bottom: 1px solid currentColor;
}
</style>
