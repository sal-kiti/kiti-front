<template>
  <q-page padding>
    <h1>{{ $t('athlete', 2) }}</h1>
    <form class="search-form" role="search" @submit.prevent="submit">
      <q-input
        v-model="form.search"
        outlined
        dense
        :label="$t('athlete_page.search_label')"
        :hint="$t('athlete_page.search_hint')"
      />
      <label class="select-field">
        <span>{{ $t('stats.max_results') }}</span>
        <select v-model="form.limit">
          <option v-for="option in limitOptions" :key="option" :value="option">
            {{ option }}
          </option>
        </select>
      </label>
      <label v-if="showInfoFilter" class="select-field">
        <span>{{ $t('athlete_page.info_filter') }}</span>
        <select v-model="form.info">
          <option value="">{{ $t('athlete_page.info_any') }}</option>
          <option value="merit">{{ $t('athlete_page.merit_holders') }}</option>
          <option value="licence">{{ $t('athlete_page.licence_holders') }}</option>
        </select>
      </label>
      <div class="row q-gutter-sm">
        <q-btn type="submit" color="primary" :label="$t('search')" :disable="!canSearch" />
        <q-btn type="button" outline :label="$t('competition.reset')" @click="reset" />
      </div>
    </form>

    <section v-if="active" aria-labelledby="athlete-search-results" :aria-busy="loading">
      <h2 id="athlete-search-results">{{ $t('results.title') }}</h2>
      <p v-if="loading" role="status">{{ $t('athlete_page.loading') }}</p>
      <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
        {{ $t('error_loading') }}
        <template #action><q-btn flat :label="$t('retry')" @click="load" /></template>
      </q-banner>
      <p v-else-if="athletes.length === 0" role="status">{{ $t('athlete_page.empty') }}</p>
      <template v-else>
        <p role="status">{{ $t('stats.count', { count }) }}</p>
        <div class="athlete-table">
          <table>
            <caption class="visually-hidden">
              {{
                $t('results.title')
              }}
            </caption>
            <thead>
              <tr>
                <th scope="col">{{ $t('athlete_page.sport_id') }}</th>
                <th scope="col">{{ $t('name') }}</th>
                <th scope="col">{{ $t('stats.club') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="athlete in athletes"
                :key="athlete.id"
                class="athlete-row"
                @click="open(athlete.id)"
              >
                <td>
                  {{ athlete.sport_id }}
                  <AthleteAdminLink
                    :athlete-id="athlete.id"
                    :name="`${athlete.first_name} ${athlete.last_name}`"
                    class="q-ml-sm"
                  />
                </td>
                <td>
                  <router-link
                    class="internal-link"
                    :to="{ name: 'athlete-details', params: { id: athlete.id } }"
                    @click.stop
                  >
                    {{ athlete.first_name }} {{ athlete.last_name }}
                  </router-link>
                </td>
                <td>{{ athlete.organization_info.name }}</td>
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
  </q-page>
</template>

<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { getAthletes, type Athlete, type AthleteQuery } from '@/services/kiti/athletes'
import { useAppStore } from '@/stores/app'
import AthleteAdminLink from '@/components/AthleteAdminLink.vue'

const limitOptions = ['10', '25', '50', '100']
const route = useRoute()
const router = useRouter()
const { locale } = useI18n()
const app = useAppStore()
const form = reactive({ search: '', limit: '10', info: '' })
const query = ref<AthleteQuery | null>(null)
const athletes = ref<Athlete[]>([])
const count = ref(0)
const page = ref(1)
const loading = ref(false)
const error = ref(false)
let generation = 0

const showInfoFilter = computed(() => app.userStatus === 'ready' && app.user.is_authenticated)
const active = computed(() => query.value !== null)
const pageSize = computed(() => query.value?.limit ?? 10)
const canSearch = computed(() => form.search.trim() !== '' || (showInfoFilter.value && !!form.info))

function first(value: unknown) {
  return typeof value === 'string' ? value : ''
}

async function load() {
  const current = query.value
  if (!current) return
  const request = ++generation
  loading.value = true
  error.value = false
  try {
    const data = await getAthletes({ ...current, page: page.value })
    if (request !== generation) return
    athletes.value = data.results
    count.value = data.count
  } catch {
    if (request !== generation) return
    athletes.value = []
    error.value = true
  } finally {
    if (request === generation) loading.value = false
  }
}

function submit() {
  if (!canSearch.value) return
  void router.push({
    query: {
      search: form.search.trim(),
      limit: form.limit,
      ...(form.info && showInfoFilter.value ? { info: form.info } : {}),
      load: '1',
    },
  })
}

function reset() {
  void router.push({ query: {} })
}

function open(id: number) {
  void router.push({ name: 'athlete-details', params: { id } })
}

function changePage(step: number) {
  void router.push({ query: { ...route.query, page: String(page.value + step) } })
}

watch(
  [() => route.query, showInfoFilter],
  () => {
    const source = route.query
    form.search = first(source.search)
    form.limit = limitOptions.includes(first(source.limit)) ? first(source.limit) : '10'
    const info = first(source.info)
    form.info = showInfoFilter.value && (info === 'merit' || info === 'licence') ? info : ''
    const pageNumber = Number(first(source.page))
    page.value = Number.isInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1
    const search = form.search.trim()
    if (source.load && (search || form.info)) {
      query.value = {
        search,
        limit: Number(form.limit),
        ...(form.info ? { info: form.info as 'merit' | 'licence' } : {}),
      }
      void load()
    } else {
      generation++
      query.value = null
      athletes.value = []
      loading.value = false
    }
  },
  { immediate: true },
)
watch(locale, () => void load())
onUnmounted(() => {
  generation++
})
</script>

<style scoped>
.search-form {
  display: grid;
  gap: 1rem;
  max-width: 40rem;
  margin-bottom: 1.5rem;
}
.select-field {
  display: grid;
  gap: 0.25rem;
}
.select-field select {
  font: inherit;
  padding: 0.5rem;
}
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
.athlete-row {
  cursor: pointer;
}
.athlete-row:hover {
  background: rgb(128 128 128 / 15%);
}
</style>
