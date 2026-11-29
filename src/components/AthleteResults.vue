<template>
  <section :aria-busy="loading">
    <p v-if="loading" role="status">{{ $t('athlete_page.loading_results') }}</p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t('athlete_page.results_error') }}
      <template #action><q-btn flat :label="$t('retry')" @click="load" /></template>
    </q-banner>
    <p v-else-if="results.length === 0" role="status">{{ $t('athlete_page.no_results') }}</p>
    <template v-else>
      <div class="row q-col-gutter-md">
        <section class="col-12 col-xl-6" aria-labelledby="athlete-best-heading">
          <h2 id="athlete-best-heading">{{ $t('athlete_page.personal_bests') }}</h2>
          <div class="athlete-table">
            <table>
              <thead>
                <tr>
                  <th scope="col">{{ $t('competition.type') }}</th>
                  <th scope="col">{{ $t('stats.category') }}</th>
                  <th scope="col">{{ $t('stats.result') }}</th>
                  <th scope="col">{{ $t('date') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="item in bests"
                  :key="item.id"
                  class="clickable-row"
                  @click="open(item.competition.id)"
                >
                  <td>
                    <router-link
                      class="athlete-link"
                      :to="{ name: 'competition-details', params: { id: item.competition.id } }"
                      @click.stop
                    >
                      {{ item.competition.type_info.name }}
                    </router-link>
                  </td>
                  <td>{{ item.category }}</td>
                  <td>{{ formatAthleteResult(item) }}</td>
                  <td>{{ item.competition.date_start }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        <section
          v-if="records.length"
          class="col-12 col-xl-6"
          aria-labelledby="athlete-rec-heading"
        >
          <h2 id="athlete-rec-heading">{{ $t('record', 2) }}</h2>
          <div class="athlete-table">
            <table>
              <thead>
                <tr>
                  <th scope="col">{{ $t('record', 1) }}</th>
                  <th scope="col">{{ $t('competition.type') }}</th>
                  <th scope="col">{{ $t('stats.category') }}</th>
                  <th scope="col">{{ $t('stats.result') }}</th>
                  <th scope="col">{{ $t('date') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="record in records"
                  :key="record.key"
                  class="clickable-row"
                  @click="open(record.competitionId)"
                >
                  <td>{{ record.level }}</td>
                  <td>
                    <router-link
                      class="athlete-link"
                      :to="{ name: 'competition-details', params: { id: record.competitionId } }"
                      @click.stop
                    >
                      {{ record.type }}
                    </router-link>
                  </td>
                  <td>{{ record.category }}</td>
                  <td>{{ record.result }}</td>
                  <td>{{ record.date }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <section aria-labelledby="athlete-results-heading">
        <h2 id="athlete-results-heading">{{ $t('results.title') }}</h2>
        <div class="athlete-table">
          <table>
            <thead>
              <tr>
                <th scope="col">{{ $t('date') }}</th>
                <th scope="col">{{ $t('competition.title', 1) }}</th>
                <th scope="col">{{ $t('competition.type') }}</th>
                <th scope="col" class="gt-sm">{{ $t('competition.level') }}</th>
                <th scope="col">{{ $t('stats.category') }}</th>
                <th scope="col" class="gt-xs">#</th>
                <th scope="col">{{ $t('stats.result') }}</th>
                <th scope="col" class="gt-sm">{{ $t('results.info') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in sorted"
                :key="item.id"
                class="clickable-row"
                @click="open(item.competition.id)"
              >
                <td>{{ item.competition.date_start }}</td>
                <td>
                  <router-link
                    class="athlete-link"
                    :to="{ name: 'competition-details', params: { id: item.competition.id } }"
                    @click.stop
                  >
                    {{ item.competition.name }}
                  </router-link>
                </td>
                <td>{{ item.competition.type_info.abbreviation }}</td>
                <td class="gt-sm">{{ item.competition.level_info.abbreviation }}</td>
                <td>{{ item.category }}</td>
                <td class="gt-xs">{{ item.position }}</td>
                <td>{{ formatAthleteResult(item) }}</td>
                <td class="gt-sm">
                  {{ item.info }} {{ formatRecords(item) }}
                  <span v-if="item.approved === false">({{ $t('results.unconfirmed') }})</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { getAthleteResults, type AthleteResult } from '@/services/kiti/athletes'
import { activeRecords, formatAthleteResult, personalBests, sortByDate } from '@/utils/athletes'
import { formatRecords } from '@/utils/results'

const props = defineProps<{ athleteId: number }>()
const { locale } = useI18n()
const router = useRouter()
const results = ref<AthleteResult[]>([])
const loading = ref(false)
const error = ref(false)
let generation = 0

const bests = computed(() => personalBests(results.value))
const records = computed(() => activeRecords(results.value))
const sorted = computed(() => sortByDate(results.value))

function open(id: number) {
  void router.push({ name: 'competition-details', params: { id } })
}

async function load() {
  const request = ++generation
  loading.value = true
  error.value = false
  try {
    const data = await getAthleteResults(props.athleteId)
    if (request === generation) results.value = data
  } catch {
    if (request !== generation) return
    results.value = []
    error.value = true
  } finally {
    if (request === generation) loading.value = false
  }
}

watch([() => props.athleteId, locale], () => void load(), { immediate: true })
onUnmounted(() => {
  generation++
})
</script>

<style scoped>
.athlete-table {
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
.athlete-link {
  color: inherit;
}
.clickable-row {
  cursor: pointer;
}
.clickable-row:hover {
  background: rgb(128 128 128 / 15%);
}
</style>
