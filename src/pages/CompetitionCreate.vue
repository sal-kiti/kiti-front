<template>
  <q-page padding :aria-busy="loading || loadingTypes || refreshing || saving">
    <h1>{{ $t(editing ? 'competition.edit' : 'competition.create') }}</h1>
    <p v-if="loading" aria-live="polite" aria-atomic="true">
      {{ $t('competition.loading_detail') }}
    </p>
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
      <p v-if="created" aria-live="polite" aria-atomic="true">
        {{ $t(editing ? 'competition.saved' : 'competition.created') }}
        <router-link :to="{ name: 'competition-details', params: { id: created.id } }">
          {{ created.name }}
        </router-link>
      </p>
      <div
        v-else-if="
          (!organizations.length && !competition) ||
          (!sports.length && !competition) ||
          !levels.length
        "
      >
        <p aria-live="polite" aria-atomic="true">{{ $t('competition.required_options') }}</p>
        <q-btn outline :label="$t('retry')" @click="load" />
        <q-btn flat :to="backRoute" :label="$t('back')" />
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
          <select
            v-model.number="form.organization"
            :required="!competition || !!competition.organization"
            :disabled="saving"
          >
            <option :value="0" :disabled="!competition || !!competition.organization">
              {{
                $t(
                  competition && !competition.organization
                    ? 'competition.no_organizer'
                    : 'competition.select',
                )
              }}
            </option>
            <option v-for="item in organizations" :key="item.id" :value="item.id">
              {{ item.name }}
            </option>
          </select>
        </label>
        <label>
          {{ $t('competition.sport') }}
          <select
            v-model.number="sport"
            :required="!competition || !!competition.type_info.sport"
            :disabled="saving"
          >
            <option :value="0" :disabled="!competition || !!competition.type_info.sport">
              {{
                $t(
                  competition && !competition.type_info.sport
                    ? 'competition.no_sport'
                    : 'competition.select',
                )
              }}
            </option>
            <option v-for="item in sports" :key="item.id" :value="item.id">{{ item.name }}</option>
          </select>
        </label>
        <p v-if="loadingTypes" aria-live="polite" aria-atomic="true">
          {{ $t('competition.loading_types') }}
        </p>
        <q-banner v-if="typeError" role="alert" class="text-negative">
          {{ $t('competition.types_error') }}
          <template #action><q-btn flat :label="$t('retry')" @click="loadTypes(true)" /></template>
        </q-banner>
        <p
          v-else-if="sport && !loadingTypes && !types.length"
          aria-live="polite"
          aria-atomic="true"
        >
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
        <p v-if="saving" aria-live="polite" aria-atomic="true">{{ $t('competition.saving') }}</p>
        <div class="row q-gutter-sm">
          <q-btn
            type="submit"
            color="primary"
            :disable="saving || loadingTypes || typeError || refreshing"
            :label="$t(editing ? 'competition.save' : 'competition.create')"
          />
          <q-btn outline :disable="saving" :to="backRoute" :label="$t('back')" />
        </div>
      </form>
    </template>
    <p v-else-if="editing && competition && !competition.event" role="alert">
      {{ $t('competition.edit_requires_event') }}
    </p>
    <p v-else role="alert">
      {{ $t(editing ? 'competition.update_denied' : 'competition.create_denied') }}
    </p>
  </q-page>
</template>

<script setup lang="ts">
import axios from 'axios'
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  createCompetition,
  getCompetition,
  getCompetitionLevels,
  getCompetitionTypes,
  getSports,
  patchCompetitionDetails,
} from '@/services/kiti/competitions'
import eventsAPI from '@/services/kiti/events'
import { getManagedOrganizations, type Organization } from '@/services/kiti/info'
import type { components } from '@/services/kiti/schema'
import { useAppStore } from '@/stores/app'

const route = useRoute()
const router = useRouter()
const app = useAppStore()
const { t, locale } = useI18n()
const event = ref<components['schemas']['EventLimited'] | null>(null)
const competition = ref<Awaited<ReturnType<typeof getCompetition>> | null>(null)
const editing = computed(() => route.name === 'competition-edit')
const backRoute = computed(() =>
  competition.value
    ? { name: 'competition-details', params: { id: competition.value.id } }
    : { name: 'event-details', params: { id: event.value?.id ?? 0 } },
)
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
    app.user?.is_authenticated &&
    (editing.value ? competition.value?.permissions.update === true : canCreateEvent.value),
)
const canCreateEvent = ref(false)

type CompetitionData = NonNullable<Awaited<ReturnType<typeof getCompetition>>>
type CompetitionLoadContext = {
  currentCompetition: CompetitionData | null
  current: components['schemas']['EventLimited'] | components['schemas']['Event']
  sourceEvent: components['schemas']['Event'] | null
}

function resetLoadState() {
  loading.value = false
  typesGeneration++
  referenceGeneration++
  refreshing.value = false
  referenceError.value = false
  refreshPending = false
  event.value = null
  competition.value = null
  canCreateEvent.value = false
  created.value = null
  loadError.value = ''
  saveError.value = ''
  validationErrors.value = []
  sport.value = 0
  types.value = []
  loadingTypes.value = false
  saving.value = false
}

function routeCompetitionId() {
  const raw = route.params.id
  const id = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : Number.NaN
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

function loadErrorMessage(error: unknown) {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined
  if (status === 404) return 'error_404'
  if (status === 401 || status === 403) {
    return editing.value ? 'competition.update_denied' : 'competition.create_denied'
  }
  return 'error_loading'
}

async function loadCompetitionContext(
  id: number,
  request: number,
): Promise<CompetitionLoadContext | null> {
  const currentCompetition = editing.value ? ((await getCompetition(id)) ?? null) : null
  if (request !== generation) return null
  if (currentCompetition && (!currentCompetition.permissions.update || !currentCompetition.event)) {
    competition.value = currentCompetition
    return null
  }
  const response = currentCompetition?.event_info
    ? null
    : await eventsAPI.getEvent(currentCompetition?.event ?? id)
  if (request !== generation) return null
  const current = currentCompetition?.event_info ?? response?.data
  if (!current) throw new Error('Competition event information is missing')
  event.value = current
  competition.value = currentCompetition
  const sourceEvent = currentCompetition ? null : (response?.data ?? null)
  canCreateEvent.value = sourceEvent?.permissions.update === true
  if (!currentCompetition && !canCreateEvent.value) return null
  return { currentCompetition, current, sourceEvent }
}

function organizationSelection(
  currentCompetition: CompetitionLoadContext['currentCompetition'],
  sourceEvent: CompetitionLoadContext['sourceEvent'],
  managed: Organization[],
) {
  if (currentCompetition) return currentCompetition.organization ?? 0
  if (sourceEvent && managed.some((item) => item.id === sourceEvent.organization)) {
    return sourceEvent.organization ?? 0
  }
  return 0
}

function setLoadedForm(context: CompetitionLoadContext) {
  const { currentCompetition, current } = context
  Object.assign(form, {
    name: currentCompetition?.name ?? current.name,
    description: currentCompetition
      ? (currentCompetition.description ?? '')
      : (current.description ?? ''),
    location: currentCompetition?.location ?? context.sourceEvent?.location ?? '',
    date_start: currentCompetition?.date_start ?? current.date_start,
    date_end: currentCompetition?.date_end ?? current.date_end,
    organization: organizationSelection(
      currentCompetition,
      context.sourceEvent,
      organizations.value,
    ),
    type: currentCompetition?.type ?? 0,
    level: currentCompetition?.level ?? 0,
  })
}

async function loadReferenceData(context: CompetitionLoadContext, request: number) {
  const [managed, availableSports, availableLevels] = await Promise.all([
    getManagedOrganizations(),
    getSports(),
    getCompetitionLevels(),
  ])
  if (request !== generation) return
  const { currentCompetition } = context
  const existingOrg = currentCompetition?.organization_info
  organizations.value =
    existingOrg && !managed.some((item) => item.id === existingOrg.id)
      ? [existingOrg, ...managed]
      : managed
  sports.value = availableSports
  levels.value =
    currentCompetition && !availableLevels.some((item) => item.id === currentCompetition.level)
      ? [currentCompetition.level_info, ...availableLevels]
      : availableLevels
  sport.value = currentCompetition?.type_info.sport ?? 0
  if (currentCompetition && !sport.value) types.value = [currentCompetition.type_info]
  setLoadedForm(context)
}

async function load() {
  const request = ++generation
  resetLoadState()
  const id = routeCompetitionId()
  if (id === null) {
    loadError.value = 'error_404'
    loading.value = false
    return
  }
  loading.value = true
  try {
    const context = await loadCompetitionContext(id, request)
    if (context && request === generation) await loadReferenceData(context, request)
  } catch (error) {
    if (request !== generation) return
    loadError.value = loadErrorMessage(error)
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
    const existingOrg = competition.value?.organization_info
    organizations.value =
      existingOrg && !managed.some((item) => item.id === existingOrg.id)
        ? [existingOrg, ...managed]
        : managed
    sports.value = availableSports
    levels.value =
      competition.value && !availableLevels.some((item) => item.id === competition.value?.level)
        ? [competition.value.level_info, ...availableLevels]
        : availableLevels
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
    const currentType = competition.value?.type_info
    if (currentType && !currentType.sport) types.value = [currentType]
    loadingTypes.value = false
    return
  }
  loadingTypes.value = true
  try {
    const data = await getCompetitionTypes(sport.value)
    if (request === typesGeneration) {
      const current = competition.value
      if (
        current?.type_info.sport === sport.value &&
        !data.some((item) => item.id === current.type)
      ) {
        types.value = [current.type_info, ...data]
      } else {
        types.value = data
      }
    }
  } catch {
    if (request === typesGeneration) typeError.value = true
  } finally {
    if (request === typesGeneration) loadingTypes.value = false
  }
}

function validOrganizationSelection() {
  const selected = organizations.value.some((item) => item.id === form.organization)
  const existingUnassigned =
    competition.value && !competition.value.organization && !form.organization
  return Boolean(selected || existingUnassigned)
}

function validSportSelection() {
  const selected = sports.value.some((item) => item.id === sport.value)
  const existingWithoutSport =
    competition.value &&
    !competition.value.type_info.sport &&
    !sport.value &&
    form.type === competition.value.type
  return Boolean(selected || existingWithoutSport)
}

function validSaveSelections(type: components['schemas']['CompetitionType'] | undefined) {
  return (
    validOrganizationSelection() &&
    validSportSelection() &&
    type !== undefined &&
    levels.value.some((item) => item.id === form.level)
  )
}

function setSelectionError() {
  saveError.value = 'competition.invalid_selection'
}

function validateCompetitionDates(current: components['schemas']['EventLimited']) {
  if (
    form.date_start < current.date_start ||
    form.date_end > current.date_end ||
    form.date_end < form.date_start
  ) {
    saveError.value = 'competition.event_dates_error'
    return false
  }
  return true
}

function competitionSaveError(error: unknown) {
  const denied = axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)
  if (denied) {
    return editing.value ? 'competition.update_denied' : 'competition.create_denied'
  }
  return editing.value ? 'competition.update_failed' : 'competition.save_error'
}

function updateCompetitionValidationErrors(error: unknown) {
  if (!axios.isAxiosError(error) || error.response?.status !== 400) return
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
    return
  }
  if (Array.isArray(data)) {
    validationErrors.value = data.filter(
      (message): message is string => typeof message === 'string',
    )
  }
}

async function saveCompetition(
  current: components['schemas']['EventLimited'],
  type: components['schemas']['CompetitionType'],
) {
  if (competition.value) {
    const { organization, ...otherFields } = form
    return patchCompetitionDetails(competition.value.id, {
      ...otherFields,
      ...(organization ? { organization } : {}),
    })
  }
  return createCompetition({
    ...form,
    event: current.id,
    ...(type.layout === undefined ? {} : { layout: type.layout }),
  })
}

async function openSavedCompetition(request: number) {
  if (request !== generation || !created.value) return
  try {
    await router.push({ name: 'competition-details', params: { id: created.value.id } })
  } catch (error) {
    console.error('Failed to open created competition:', error)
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
  if (!type || !validSaveSelections(type)) {
    setSelectionError()
    return
  }
  if (!validateCompetitionDates(current)) return
  const request = generation
  saving.value = true
  try {
    const result = await saveCompetition(current, type)
    if (request === generation) created.value = result
  } catch (error) {
    if (request !== generation) return
    saveError.value = competitionSaveError(error)
    updateCompetitionValidationErrors(error)
  } finally {
    if (request === generation) saving.value = false
  }
  await openSavedCompetition(request)
}

watch([() => route.name, () => route.params.id], () => void load(), { immediate: true })
watch(sport, () => void loadTypes(), { flush: 'sync' })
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
