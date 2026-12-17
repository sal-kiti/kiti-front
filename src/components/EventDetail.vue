<template>
  <q-page padding :aria-busy="loading">
    <q-breadcrumbs class="q-mb-md">
      <q-breadcrumbs-el :label="$t('event.title', 2)" to="/events" />
      <q-breadcrumbs-el :label="event?.name || '-'" />
    </q-breadcrumbs>

    <q-inner-loading :showing="loading">
      <q-spinner />
    </q-inner-loading>
    <p v-if="loading" aria-live="polite" aria-atomic="true">{{ $t('event.loading_detail') }}</p>

    <q-banner v-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t(error) }}
      <template v-if="retryable" #action>
        <q-btn flat :label="$t('retry')" @click="loadEvent()" />
      </template>
    </q-banner>

    <div v-if="event">
      <div class="row">
        <div class="col-12">
          <h1>{{ event.name }}</h1>
          <q-btn
            v-if="
              app.userStatus === 'ready' &&
              app.user?.is_authenticated &&
              app.editMode &&
              event.permissions?.update
            "
            :to="{ name: 'event-edit', params: { id: event.id } }"
            outline
            :label="$t('event.edit')"
            class="q-mb-md"
          />
          <q-btn
            v-if="canAdmin"
            outline
            :href="legacyAdminUrl('event', String(event.id))"
            :label="$t('athlete_page.admin')"
            :aria-label="$t('athlete_page.admin_for', { name: event.name })"
            class="q-mb-md q-ml-sm"
          />
        </div>
      </div>
      <div class="row">
        <div class="col-12 bg-secondary q-mb-md">
          <h2 class="heading-background">{{ $t('event.info') }}</h2>
        </div>
        <div class="col-12">
          <EventInformationBasic :event="event" />
        </div>
      </div>
      <div v-if="managePermission" class="row">
        <div class="col-12">
          <EventInformationManagement
            :event="event"
            :can-update="canManageStatus"
            :saving="saving || loading"
            @update:event="handleEventUpdate"
          />
        </div>
      </div>
      <EventContacts
        v-if="app.userStatus === 'ready' && app.user?.is_authenticated"
        :event-id="event.id"
        :event="event"
      />
      <div class="row">
        <div class="col-12 bg-secondary q-mb-md">
          <h2 class="heading-background">{{ $t('competition.title', 2) }}</h2>
        </div>
        <div class="col-12">
          <q-btn
            v-if="
              app.userStatus === 'ready' &&
              app.user?.is_authenticated &&
              app.editMode &&
              event.permissions?.update
            "
            :to="{ name: 'competition-create', params: { id: event.id } }"
            outline
            :label="$t('competition.create')"
            class="q-mb-md"
          />
          <CompetitionList :event-id="event.id" :revision="competitionRevision" />
        </div>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { matReportProblem } from '@quasar/extras/material-icons'
import axios from 'axios'
import { Notify } from 'quasar'
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

import eventsAPI, { type EventPatch } from '@/services/kiti/events'
import type { components } from '@/services/kiti/schema'
import { useAppStore } from '@/stores/app'
import CompetitionList from './CompetitionList.vue'
import EventInformationBasic from './EventInformationBasic.vue'
import EventInformationManagement from './EventInformationManagement.vue'
import EventContacts from './EventContacts.vue'
import { legacyAdminUrl } from '@/utils/url'

type Event = components['schemas']['Event']

const { t, locale } = useI18n()
const route = useRoute()
const app = useAppStore()
const loading = ref(true)
const error = ref<'error_404' | 'error_loading' | null>(null)
const event = ref<Event | null>(null)
const saving = ref(false)
const competitionRevision = ref(0)
const retryable = ref(false)
let generation = 0
let localeReloadPending = false

function showUnknownLoadError() {
  Notify.create({
    color: 'negative',
    position: 'top',
    message: t('error_loading'),
    icon: matReportProblem,
  })
  error.value = 'error_loading'
}

async function loadEvent(preserveEvent = false) {
  if (route.name !== 'event-details') return
  const request = ++generation
  const routeId = route.params.id
  const id = typeof routeId === 'string' && /^\d+$/.test(routeId) ? Number(routeId) : Number.NaN
  if (!preserveEvent) event.value = null
  error.value = null
  retryable.value = false
  loading.value = true
  if (!preserveEvent) saving.value = false
  try {
    if (!Number.isSafeInteger(id) || id < 1) {
      showUnknownLoadError()
      return
    }
    const res = await eventsAPI.getEvent(id)
    if (request !== generation) return
    event.value = res.data
  } catch (err) {
    if (request !== generation) return
    if (axios.isAxiosError(err) && err.response?.status === 404) {
      error.value = 'error_404'
    } else {
      retryable.value = true
      showUnknownLoadError()
    }
  } finally {
    if (request === generation) loading.value = false
  }
}

watch(
  () => route.params.id,
  () => {
    localeReloadPending = false
    void loadEvent()
  },
  { immediate: true, flush: 'sync' },
)
watch(
  locale,
  () => {
    if (saving.value) localeReloadPending = true
    else void loadEvent(true)
  },
  { flush: 'sync' },
)
onUnmounted(() => {
  generation++
  localeReloadPending = false
})

const managePermission = computed(
  () =>
    app.userStatus === 'ready' &&
    app.user?.is_authenticated === true &&
    event.value !== null &&
    (event.value.locked !== undefined ||
      event.value.safety_plan !== undefined ||
      event.value.notes !== undefined),
)
const canAdmin = computed(
  () =>
    app.userStatus === 'ready' &&
    app.user?.is_authenticated === true &&
    app.user.is_staff === true &&
    app.editMode &&
    event.value !== null,
)
const canManageStatus = computed(() => {
  const user = app.user
  const currentEvent = event.value
  if (
    !managePermission.value ||
    !user ||
    !currentEvent ||
    currentEvent.permissions?.update !== true
  )
    return false

  return (
    user.is_staff === true ||
    user.is_superuser === true ||
    user.area_manager?.includes(currentEvent.organization) === true ||
    currentEvent.competitions.some(
      (competition) => user.sport_manager?.includes(competition.sport) === true,
    )
  )
})

async function handleEventUpdate(updated: EventPatch) {
  if (
    updated.id !== event.value?.id ||
    !canManageStatus.value ||
    !app.editMode ||
    saving.value ||
    loading.value
  )
    return
  const request = generation
  saving.value = true
  try {
    const res = await eventsAPI.patchEvent(Number(updated.id), updated)
    if (request !== generation) return
    event.value = res.data
    competitionRevision.value++
  } catch (err) {
    if (axios.isAxiosError(err) && [401, 403].includes(err.response?.status ?? 0)) {
      Notify.create({
        color: 'negative',
        position: 'top',
        message: t('error_update_no_permission'),
        icon: matReportProblem,
      })
    } else {
      Notify.create({
        color: 'negative',
        position: 'top',
        message: t('error_loading'),
        icon: matReportProblem,
      })
    }
  } finally {
    if (request === generation) {
      saving.value = false
      if (localeReloadPending) {
        localeReloadPending = false
        void loadEvent(true)
      }
    }
  }
}
</script>
