<template>
  <section aria-labelledby="record-results-heading" :aria-busy="loading">
    <h2 id="record-results-heading">{{ $t('record_page.results') }}</h2>
    <p v-if="loading" role="status">{{ $t('record_page.loading') }}</p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t('error_loading') }}
      <template #action><q-btn flat :label="$t('retry')" @click="load" /></template>
    </q-banner>
    <p v-else-if="groups.length === 0" role="status">{{ $t('record_page.empty') }}</p>
    <template v-else>
      <p role="status">{{ $t('record_page.count', { count: rows.length }) }}</p>
      <div v-for="group in groups" :key="group.type" class="record-table">
        <h3>{{ group.name }}</h3>
        <table>
          <caption class="visually-hidden">
            {{
              group.name
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">{{ $t('stats.category') }}</th>
              <th scope="col">{{ $t('stats.result') }}</th>
              <th scope="col">{{ $t('record_page.status') }}</th>
              <th scope="col">{{ $t('stats.athlete') }}</th>
              <th scope="col" class="gt-sm">{{ $t('stats.club') }}</th>
              <th scope="col" class="gt-md">{{ $t('competition.title', 1) }}</th>
              <th scope="col" class="gt-md">{{ $t('date') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in group.rows"
              :key="row.id"
              class="clickable-row"
              @click="open(row.result.competition.id)"
            >
              <td>{{ recordCategory(row) }}</td>
              <td>{{ recordValue(row) }}</td>
              <td>{{ status(row) }}</td>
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
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { getRecords, type RecordQuery, type RecordRow } from '@/services/kiti/records'
import { groupByType, recordCategory, recordValue } from '@/utils/records'

const props = defineProps<{ query: RecordQuery }>()
const { locale, t } = useI18n()
const router = useRouter()
const rows = ref<RecordRow[]>([])
const loading = ref(false)
const error = ref(false)
const groups = computed(() => groupByType(rows.value))
let generation = 0

function status(row: RecordRow) {
  if (row.historical) return t('record_page.historical')
  return row.approved ? t('record_page.approved') : t('record_page.preliminary')
}

function open(id: number) {
  void router.push({ name: 'competition-details', params: { id } })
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
