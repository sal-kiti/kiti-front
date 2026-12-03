<template>
  <q-page padding :aria-busy="loading || saving">
    <h1>{{ $t(creating ? 'event.create' : 'event.edit') }}</h1>
    <p v-if="loading" aria-live="polite" aria-atomic="true">{{ $t('event.loading_detail') }}</p>
    <q-banner v-else-if="loadError" role="alert" class="text-negative q-mb-md">
      {{ $t(loadError) }}
      <template v-if="loadError === 'error_loading'" #action>
        <q-btn flat :label="$t('retry')" @click="load" />
      </template>
    </q-banner>
    <template v-else-if="canManage">
      <p v-if="saved" aria-live="polite" aria-atomic="true">
        {{ $t(creating ? 'event.created' : 'event.saved') }}
        <router-link v-if="event" :to="{ name: 'event-details', params: { id: event.id } }">
          {{ event.name }}
        </router-link>
      </p>
      <div v-else-if="creating && organizations.length === 0">
        <p aria-live="polite" aria-atomic="true">{{ $t('event.organizations_empty') }}</p>
        <q-btn outline :label="$t('retry')" @click="load" />
        <q-btn flat to="/events" :label="$t('back')" />
      </div>
      <form v-else class="event-form" @submit.prevent="save">
        <label>
          {{ $t('organizer') }}
          <select v-model.number="form.organization" required :disabled="saving">
            <option :value="0" disabled>{{ $t('event.choose_organization') }}</option>
            <option
              v-for="organization in organizations"
              :key="organization.id"
              :value="organization.id"
            >
              {{ organization.name }}
            </option>
          </select>
        </label>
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
        <label
          >{{ $t('categories') }} <textarea v-model="form.categories" :disabled="saving" />
        </label>
        <label
          >{{ $t('web_page') }} <input v-model="form.web_page" type="url" :disabled="saving"
        /></label>
        <label
          >{{ $t('invitation') }} <input v-model="form.invitation" type="url" :disabled="saving"
        /></label>
        <label v-if="creating || event?.safety_plan !== undefined" class="checkbox">
          <input v-model="form.safety_plan" type="checkbox" :disabled="saving" />
          {{ $t('safety_plan') }}
        </label>
        <label v-if="creating || event?.notes !== undefined"
          >{{ $t('notes') }} <textarea v-model="form.notes" :disabled="saving" />
        </label>
        <q-banner v-if="saveError" role="alert" class="text-negative">
          {{ $t(saveError) }}
          <ul v-if="validationErrors.length">
            <li v-for="message in validationErrors" :key="message">{{ message }}</li>
          </ul>
        </q-banner>
        <div class="row q-gutter-sm">
          <q-btn type="submit" color="primary" :disable="saving" :label="$t('event.save')" />
          <q-btn
            outline
            :disable="saving"
            :to="event ? { name: 'event-details', params: { id: event.id } } : '/events'"
            :label="$t('back')"
          />
        </div>
        <p v-if="saving" aria-live="polite" aria-atomic="true">{{ $t('event.saving') }}</p>
      </form>
    </template>
    <p v-else role="alert">{{ $t(creating ? 'event.create_denied' : 'event.denied') }}</p>
  </q-page>
</template>

<script setup lang="ts">
import axios from 'axios'
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import eventsAPI, { type EventPatch } from '@/services/kiti/events'
import { getManagedOrganizations, type Organization } from '@/services/kiti/info'
import type { components } from '@/services/kiti/schema'
import { useAppStore } from '@/stores/app'

type Event = components['schemas']['Event']
const route = useRoute()
const router = useRouter()
const app = useAppStore()
const { t } = useI18n()
const event = ref<Event | null>(null)
const creating = computed(() => route.name === 'event-create')
const organizations = ref<Organization[]>([])
const loading = ref(false)
const saving = ref(false)
const saved = ref(false)
const loadError = ref('')
const saveError = ref('')
const validationErrors = ref<string[]>([])
const form = reactive({
  organization: 0,
  name: '',
  description: '',
  location: '',
  date_start: '',
  date_end: '',
  categories: '',
  web_page: '',
  invitation: '',
  safety_plan: false,
  notes: '',
})
let generation = 0
const canEdit = computed(
  () =>
    app.userStatus === 'ready' &&
    app.user.is_authenticated &&
    event.value?.permissions.update === true,
)
const canManage = computed(
  () =>
    app.userStatus === 'ready' && app.user.is_authenticated && (creating.value || canEdit.value),
)

function resetLoadState() {
  loading.value = false
  saving.value = false
  event.value = null
  loadError.value = ''
  saveError.value = ''
  validationErrors.value = []
  saving.value = false
  saved.value = false
  organizations.value = []
  Object.assign(form, {
    organization: 0,
    name: '',
    description: '',
    location: '',
    date_start: '',
    date_end: '',
    categories: '',
    web_page: '',
    invitation: '',
    safety_plan: false,
    notes: '',
  })
}

function routeEventId() {
  const raw = route.params.id
  const id = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : Number.NaN
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

function setEventLoadError(error: unknown) {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined
  if (status === 404) loadError.value = 'error_404'
  else if (status === 401 || status === 403) {
    loadError.value = creating.value ? 'event.create_denied' : 'event.denied'
  } else {
    loadError.value = 'error_loading'
  }
}

async function loadOrganizations(request: number) {
  const managed = await getManagedOrganizations()
  if (request === generation) organizations.value = managed
}

async function loadExistingEvent(id: number, request: number) {
  const response = await eventsAPI.getEvent(id)
  if (request !== generation) return
  const current = response.data
  if (!current.permissions.update) {
    event.value = current
    return
  }
  const managed = await getManagedOrganizations()
  if (request !== generation) return
  organizations.value = managed.some((item) => item.id === current.organization)
    ? managed
    : [current.organization_info, ...managed]
  Object.assign(form, {
    organization: current.organization,
    name: current.name,
    description: current.description ?? '',
    location: current.location,
    date_start: current.date_start,
    date_end: current.date_end,
    categories: current.categories ?? '',
    web_page: current.web_page ?? '',
    invitation: current.invitation ?? '',
    safety_plan: current.safety_plan ?? false,
    notes: current.notes ?? '',
  })
  event.value = current
}

async function load() {
  const request = ++generation
  resetLoadState()
  const id = creating.value ? null : routeEventId()
  if (!creating.value && id === null) {
    loadError.value = 'error_404'
    return
  }
  loading.value = true
  try {
    if (id === null) await loadOrganizations(request)
    else await loadExistingEvent(id, request)
  } catch (error) {
    if (request !== generation) return
    setEventLoadError(error)
  } finally {
    if (request === generation) loading.value = false
  }
}

function validateEventForm() {
  if (form.date_end < form.date_start) {
    saveError.value = 'event.date_order_error'
    return false
  }
  if (!organizations.value.some((organization) => organization.id === form.organization)) {
    saveError.value = 'event.choose_organization'
    return false
  }
  return true
}

function eventDetails(current: Event | null) {
  return {
    organization: form.organization,
    name: form.name,
    description: form.description,
    location: form.location,
    date_start: form.date_start,
    date_end: form.date_end,
    categories: form.categories,
    web_page: form.web_page,
    invitation: form.invitation,
    ...(creating.value || current?.safety_plan !== undefined
      ? { safety_plan: form.safety_plan }
      : {}),
    ...(creating.value || current?.notes !== undefined ? { notes: form.notes } : {}),
  }
}

function eventSaveError(error: unknown) {
  if (axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)) {
    return creating.value ? 'event.create_denied' : 'event.denied'
  }
  return 'event.save_error'
}

function setEventValidationErrors(error: unknown) {
  if (!axios.isAxiosError(error) || error.response?.status !== 400) return
  const data: unknown = error.response.data
  if (Array.isArray(data)) {
    validationErrors.value = data.filter(
      (message): message is string => typeof message === 'string',
    )
    return
  }
  if (!data || typeof data !== 'object') return
  const labels: Record<string, string> = {
    organization: 'organizer',
    name: 'name',
    description: 'description',
    location: 'location',
    date_start: 'event.date_start',
    date_end: 'event.date_end',
    categories: 'categories',
    web_page: 'web_page',
    invitation: 'invitation',
    safety_plan: 'safety_plan',
    notes: 'notes',
  }
  validationErrors.value = Object.entries(data).flatMap(([field, messages]) =>
    eventFieldMessages(field, messages, labels),
  )
}

function eventFieldMessages(field: string, messages: unknown, labels: Record<string, string>) {
  if (Array.isArray(messages)) {
    return messages
      .filter((message): message is string => typeof message === 'string')
      .map((message) => formatValidationMessage(field, message, labels))
  }
  if (typeof messages === 'string') {
    return [formatValidationMessage(field, messages, labels)]
  }
  return []
}

async function saveEvent(current: Event | null, details: ReturnType<typeof eventDetails>) {
  if (current) {
    return eventsAPI.patchEvent(current.id, { ...details, id: current.id } satisfies EventPatch)
  }
  return eventsAPI.createEvent({ ...details, toc_agreement: true })
}

async function openSavedEvent(request: number) {
  if (request !== generation || !saved.value || !event.value) return
  try {
    await router.push({ name: 'event-details', params: { id: event.value.id } })
  } catch (error) {
    console.error('Failed to open saved event:', error)
  }
}

async function save() {
  if (!canManage.value || saving.value || saved.value || (!creating.value && !event.value)) return
  saveError.value = ''
  validationErrors.value = []
  if (!validateEventForm()) return
  const current = event.value
  const request = generation
  const details = eventDetails(current)
  saving.value = true
  try {
    const response = await saveEvent(current, details)
    if (request !== generation) return
    event.value = response.data
    saved.value = true
  } catch (error) {
    if (request !== generation) return
    saveError.value = eventSaveError(error)
    setEventValidationErrors(error)
  } finally {
    if (request === generation) saving.value = false
  }
  await openSavedEvent(request)
}

function formatValidationMessage(field: string, message: string, labels: Record<string, string>) {
  const label = labels[field]
  return label ? `${t(label)}: ${message}` : message
}

watch([() => route.name, () => route.params.id], () => void load(), { immediate: true })
onUnmounted(() => {
  generation++
})
</script>

<style scoped>
.event-form {
  display: grid;
  gap: 1rem;
  max-width: 48rem;
}
.event-form label:not(.checkbox) {
  display: grid;
  gap: 0.25rem;
}
.event-form input:not([type='checkbox']),
.event-form select,
.event-form textarea {
  color: inherit;
  background: transparent;
  border: 1px solid currentColor;
  border-radius: 4px;
  min-height: 2.75rem;
  padding: 0.5rem;
  width: 100%;
}
.event-form textarea {
  min-height: 5rem;
}
</style>
