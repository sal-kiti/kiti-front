<template>
  <q-page padding :aria-busy="loading || saving">
    <h1>{{ $t('event.edit') }}</h1>
    <p v-if="loading" role="status">{{ $t('event.loading_detail') }}</p>
    <q-banner v-else-if="loadError" role="alert" class="text-negative q-mb-md">
      {{ $t(loadError) }}
      <template v-if="loadError === 'error_loading'" #action>
        <q-btn flat :label="$t('retry')" @click="load" />
      </template>
    </q-banner>
    <template v-else-if="event && canEdit">
      <p v-if="saved" role="status">
        {{ $t('event.saved') }}
        <router-link :to="{ name: 'event-details', params: { id: event.id } }">
          {{ event.name }}
        </router-link>
      </p>
      <form v-else class="event-form" @submit.prevent="save">
        <label>
          {{ $t('organizer') }}
          <select v-model.number="form.organization" required :disabled="saving">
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
        <label v-if="event.safety_plan !== undefined" class="checkbox">
          <input v-model="form.safety_plan" type="checkbox" :disabled="saving" />
          {{ $t('safety_plan') }}
        </label>
        <label v-if="event.notes !== undefined"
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
            :to="{ name: 'event-details', params: { id: event.id } }"
            :label="$t('back')"
          />
        </div>
        <p v-if="saving" role="status">{{ $t('event.saving') }}</p>
      </form>
    </template>
    <p v-else-if="event" role="alert">{{ $t('event.denied') }}</p>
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

async function load() {
  const request = ++generation
  const id =
    typeof route.params.id === 'string' && /^\d+$/.test(route.params.id)
      ? Number(route.params.id)
      : NaN
  event.value = null
  loadError.value = ''
  saveError.value = ''
  validationErrors.value = []
  saving.value = false
  saved.value = false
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
  } catch (error) {
    if (request !== generation) return
    const status = axios.isAxiosError(error) ? error.response?.status : undefined
    loadError.value =
      status === 404
        ? 'error_404'
        : status === 401 || status === 403
          ? 'event.denied'
          : 'error_loading'
  } finally {
    if (request === generation) loading.value = false
  }
}

async function save() {
  if (!event.value || !canEdit.value || saving.value || saved.value) return
  saveError.value = ''
  validationErrors.value = []
  if (form.date_end < form.date_start) {
    saveError.value = 'event.date_order_error'
    return
  }
  const current = event.value
  const request = generation
  const patch: EventPatch = {
    id: current.id,
    organization: form.organization,
    name: form.name,
    description: form.description,
    location: form.location,
    date_start: form.date_start,
    date_end: form.date_end,
    categories: form.categories,
    web_page: form.web_page,
    invitation: form.invitation,
    ...(current.safety_plan !== undefined ? { safety_plan: form.safety_plan } : {}),
    ...(current.notes !== undefined ? { notes: form.notes } : {}),
  }
  saving.value = true
  try {
    const response = await eventsAPI.patchEvent(current.id, patch)
    if (request !== generation) return
    event.value = response.data
    saved.value = true
  } catch (error) {
    if (request !== generation) return
    saveError.value =
      axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)
        ? 'event.denied'
        : 'event.save_error'
    if (axios.isAxiosError(error) && error.response?.status === 400) {
      const data: unknown = error.response.data
      if (data && typeof data === 'object' && !Array.isArray(data)) {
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
          Array.isArray(messages)
            ? messages
                .filter((message): message is string => typeof message === 'string')
                .map((message) => (labels[field] ? `${t(labels[field])}: ${message}` : message))
            : typeof messages === 'string'
              ? [labels[field] ? `${t(labels[field])}: ${messages}` : messages]
              : [],
        )
      } else if (Array.isArray(data)) {
        validationErrors.value = data.filter(
          (message): message is string => typeof message === 'string',
        )
      }
    }
  } finally {
    if (request === generation) saving.value = false
  }
  if (request === generation && saved.value) {
    try {
      await router.push({ name: 'event-details', params: { id: current.id } })
    } catch (error) {
      console.error('Failed to open updated event:', error)
    }
  }
}

watch(
  () => route.params.id,
  () => void load(),
  { immediate: true },
)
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
