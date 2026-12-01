<template>
  <q-page padding :aria-busy="loading || loadingTypes || refreshing || saving">
    <h1>{{ $t('competition.create') }}</h1>
    <p v-if="loading" role="status">{{ $t('competition.loading_detail') }}</p>
    <q-banner v-else-if="loadError" role="alert" class="text-negative">
      {{ $t(loadError) }}
      <template v-if="loadError === 'error_loading'" #action>
        <q-btn flat :label="$t('retry')" @click="load" />
      </template>
    </q-banner>
    <template v-else-if="event && canCreate">
      <q-banner v-if="referenceError" role="alert" class="text-negative">
        {{ $t('error_loading') }}
        <template #action><q-btn flat :label="$t('retry')" @click="refreshReferences" /></template>
      </q-banner>
      <p v-if="created" role="status">
        {{ $t('competition.created') }}
        <router-link :to="{ name: 'competition-details', params: { id: created.id } }">
          {{ created.name }}
        </router-link>
      </p>
      <div v-else-if="!organizations.length || !sports.length || !levels.length">
        <p role="status">{{ $t('competition.required_options') }}</p>
        <q-btn outline :label="$t('retry')" @click="load" />
        <q-btn flat :to="{ name: 'event-details', params: { id: event.id } }" :label="$t('back')" />
      </div>
      <form v-else class="competition-form" @submit.prevent="save">
        <label
          >{{ $t('name') }} <input v-model="form.name" required maxlength="255" :disabled="saving"
        /></label>
        <label
          >{{ $t('description') }} <textarea v-model="form.description" :disabled="saving" />
        </label>
        <label
          >{{ $t('location') }}
          <input v-model="form.location" required maxlength="255" :disabled="saving"
        /></label>
        <label
          >{{ $t('event.date_start') }}
          <input v-model="form.date_start" type="date" required :disabled="saving"
        /></label>
        <label
          >{{ $t('event.date_end') }}
          <input v-model="form.date_end" type="date" required :disabled="saving"
        /></label>
        <label>
          {{ $t('organizer') }}
          <select v-model.number="form.organization" required :disabled="saving">
            <option :value="0" disabled>{{ $t('competition.select') }}</option>
            <option v-for="item in organizations" :key="item.id" :value="item.id">
              {{ item.name }}
            </option>
          </select>
        </label>
        <label>
          {{ $t('competition.sport') }}
          <select v-model.number="sport" required :disabled="saving">
            <option :value="0" disabled>{{ $t('competition.select') }}</option>
            <option v-for="item in sports" :key="item.id" :value="item.id">{{ item.name }}</option>
          </select>
        </label>
        <p v-if="loadingTypes" role="status">{{ $t('competition.loading_types') }}</p>
        <q-banner v-if="typeError" role="alert" class="text-negative">
          {{ $t('competition.types_error') }}
          <template #action><q-btn flat :label="$t('retry')" @click="loadTypes()" /></template>
        </q-banner>
        <p v-else-if="sport && !loadingTypes && !types.length" role="status">
          {{ $t('competition.types_empty') }}
        </p>
        <label>
          {{ $t('competition.type') }}
          <select
            v-model.number="form.type"
            required
            :disabled="saving || loadingTypes || !!typeError"
          >
            <option :value="0" disabled>{{ $t('competition.select') }}</option>
            <option v-for="item in types" :key="item.id" :value="item.id">{{ item.name }}</option>
          </select>
        </label>
        <label>
          {{ $t('competition.level') }}
          <select v-model.number="form.level" required :disabled="saving">
            <option :value="0" disabled>{{ $t('competition.select') }}</option>
            <option v-for="item in levels" :key="item.id" :value="item.id">{{ item.name }}</option>
          </select>
        </label>
        <q-banner v-if="saveError" role="alert" class="text-negative">
          {{ $t(saveError) }}
          <ul v-if="validationErrors.length">
            <li v-for="message in validationErrors" :key="message">{{ message }}</li>
          </ul>
        </q-banner>
        <p v-if="saving" role="status">{{ $t('competition.saving') }}</p>
        <div class="row q-gutter-sm">
          <q-btn
            type="submit"
            color="primary"
            :disable="saving || loadingTypes || typeError || refreshing"
            :label="$t('competition.create')"
          />
          <q-btn
            outline
            :disable="saving"
            :to="{ name: 'event-details', params: { id: event.id } }"
            :label="$t('back')"
          />
        </div>
      </form>
    </template>
    <p v-else role="alert">{{ $t('competition.create_denied') }}</p>
  </q-page>
</template>

<script setup lang="ts">
import axios from 'axios'
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  createCompetition,
  getCompetitionLevels,
  getCompetitionTypes,
  getSports,
} from '@/services/kiti/competitions'
import eventsAPI from '@/services/kiti/events'
import { getManagedOrganizations, type Organization } from '@/services/kiti/info'
import type { components } from '@/services/kiti/schema'
import { useAppStore } from '@/stores/app'

const route = useRoute()
const router = useRouter()
const app = useAppStore()
const { t, locale } = useI18n()
const event = ref<components['schemas']['Event'] | null>(null)
const organizations = ref<Organization[]>([])
const sports = ref<components['schemas']['Sport'][]>([])
const levels = ref<components['schemas']['CompetitionLevel'][]>([])
const types = ref<components['schemas']['CompetitionType'][]>([])
const sport = ref(0)
const form = reactive({
  name: '',
  description: '',
  location: '',
  date_start: '',
  date_end: '',
  organization: 0,
  type: 0,
  level: 0,
})
const loading = ref(false)
const loadingTypes = ref(false)
const refreshing = ref(false)
const referenceError = ref(false)
const saving = ref(false)
const loadError = ref('')
const typeError = ref(false)
const saveError = ref('')
const validationErrors = ref<string[]>([])
const created = ref<{ id: number; name: string } | null>(null)
let generation = 0
let typesGeneration = 0
let referenceGeneration = 0
let refreshPending = false
const canCreate = computed(
  () =>
    app.userStatus === 'ready' &&
    app.user.is_authenticated &&
    event.value?.permissions.update === true,
)

async function load() {
  const request = ++generation
  typesGeneration++
  referenceGeneration++
  refreshing.value = false
  referenceError.value = false
  refreshPending = false
  event.value = null
  created.value = null
  loadError.value = ''
  saveError.value = ''
  validationErrors.value = []
  sport.value = 0
  types.value = []
  loadingTypes.value = false
  saving.value = false
  const raw = route.params.id
  const id = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : NaN
  if (!Number.isSafeInteger(id) || id < 1) {
    loadError.value = 'error_404'
    loading.value = false
    return
  }
  loading.value = true
  try {
    const response = await eventsAPI.getEvent(id)
    if (request !== generation) return
    const current = response.data
    event.value = current
    if (!current.permissions.update) return
    const [managed, availableSports, availableLevels] = await Promise.all([
      getManagedOrganizations(),
      getSports(),
      getCompetitionLevels(),
    ])
    if (request !== generation) return
    organizations.value = managed
    sports.value = availableSports
    levels.value = availableLevels
    Object.assign(form, {
      name: current.name,
      description: current.description ?? '',
      location: current.location,
      date_start: current.date_start,
      date_end: current.date_end,
      organization: managed.some((item) => item.id === current.organization)
        ? current.organization
        : 0,
      type: 0,
      level: 0,
    })
  } catch (error) {
    if (request !== generation) return
    const status = axios.isAxiosError(error) ? error.response?.status : undefined
    loadError.value =
      status === 404
        ? 'error_404'
        : status === 401 || status === 403
          ? 'competition.create_denied'
          : 'error_loading'
  } finally {
    if (request === generation) {
      loading.value = false
      if (refreshPending) {
        refreshPending = false
        void refreshReferences()
      }
    }
  }
}

async function refreshReferences() {
  if (loading.value) {
    refreshPending = true
    return
  }
  if (!event.value || !canCreate.value) return
  const request = ++referenceGeneration
  const selectedSport = sport.value
  refreshing.value = true
  referenceError.value = false
  try {
    const [managed, availableSports, availableLevels] = await Promise.all([
      getManagedOrganizations(),
      getSports(),
      getCompetitionLevels(),
    ])
    if (request !== referenceGeneration) return
    organizations.value = managed
    sports.value = availableSports
    levels.value = availableLevels
    if (selectedSport && selectedSport === sport.value) await loadTypes(true)
  } catch {
    if (request === referenceGeneration) referenceError.value = true
  } finally {
    if (request === referenceGeneration) refreshing.value = false
  }
}

async function loadTypes(preserveSelection = false) {
  const request = ++typesGeneration
  if (!preserveSelection) {
    types.value = []
    form.type = 0
  }
  typeError.value = false
  if (!sport.value) {
    loadingTypes.value = false
    return
  }
  loadingTypes.value = true
  try {
    const data = await getCompetitionTypes(sport.value)
    if (request === typesGeneration) types.value = data
  } catch {
    if (request === typesGeneration) typeError.value = true
  } finally {
    if (request === typesGeneration) loadingTypes.value = false
  }
}

async function save() {
  const current = event.value
  if (
    !current ||
    !canCreate.value ||
    saving.value ||
    created.value ||
    loadingTypes.value ||
    typeError.value ||
    refreshing.value
  )
    return
  saveError.value = ''
  validationErrors.value = []
  const type = types.value.find((item) => item.id === form.type)
  if (
    !organizations.value.some((item) => item.id === form.organization) ||
    !sports.value.some((item) => item.id === sport.value) ||
    !type ||
    !levels.value.some((item) => item.id === form.level)
  ) {
    saveError.value = 'competition.invalid_selection'
    return
  }
  if (
    form.date_start < current.date_start ||
    form.date_end > current.date_end ||
    form.date_end < form.date_start
  ) {
    saveError.value = 'competition.event_dates_error'
    return
  }
  const request = generation
  saving.value = true
  try {
    const result = await createCompetition({
      ...form,
      event: current.id,
      ...(type.layout === undefined ? {} : { layout: type.layout }),
    })
    if (request !== generation) return
    created.value = result
  } catch (error) {
    if (request !== generation) return
    saveError.value =
      axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)
        ? 'competition.create_denied'
        : 'competition.save_error'
    if (axios.isAxiosError(error) && error.response?.status === 400) {
      const data: unknown = error.response.data
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        const labels: Record<string, string> = {
          name: 'name',
          description: 'description',
          location: 'location',
          date_start: 'event.date_start',
          date_end: 'event.date_end',
          organization: 'organizer',
          type: 'competition.type',
          level: 'competition.level',
        }
        validationErrors.value = Object.entries(data).flatMap(([field, messages]) =>
          (Array.isArray(messages) ? messages : [messages])
            .filter((message): message is string => typeof message === 'string')
            .map((message) => (labels[field] ? `${t(labels[field])}: ${message}` : message)),
        )
      } else if (Array.isArray(data))
        validationErrors.value = data.filter(
          (message): message is string => typeof message === 'string',
        )
    }
  } finally {
    if (request === generation) saving.value = false
  }
  if (request === generation && created.value) {
    try {
      await router.push({ name: 'competition-details', params: { id: created.value.id } })
    } catch (error) {
      console.error('Failed to open created competition:', error)
    }
  }
}

watch(
  () => route.params.id,
  () => void load(),
  { immediate: true },
)
watch(sport, () => void loadTypes())
watch(locale, () => void refreshReferences(), { flush: 'sync' })
onUnmounted(() => {
  generation++
  typesGeneration++
  referenceGeneration++
})
</script>

<style scoped>
.competition-form {
  display: grid;
  gap: 1rem;
  max-width: 48rem;
}
.competition-form label {
  display: grid;
  gap: 0.25rem;
}
.competition-form input,
.competition-form select,
.competition-form textarea {
  color: inherit;
  background: transparent;
  border: 1px solid currentColor;
  border-radius: 4px;
  min-height: 2.75rem;
  padding: 0.5rem;
  width: 100%;
}
.competition-form textarea {
  min-height: 5rem;
}
</style>
