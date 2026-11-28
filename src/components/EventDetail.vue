<template>
  <q-page padding>
    <q-breadcrumbs class="q-mb-md">
      <q-breadcrumbs-el :label="$t('event.title', 2)" to="/events" />
      <q-breadcrumbs-el :label="event?.name || '-'" />
    </q-breadcrumbs>

    <q-inner-loading :showing="loading">
      <q-spinner />
    </q-inner-loading>

    <q-banner v-if="error" class="text-negative q-mb-md">{{ $t(error) }}</q-banner>

    <div v-if="event">
      <div class="row">
        <div class="col-12">
          <h1>{{ event.name }}</h1>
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
            :saving="saving"
            @update:event="handleEventUpdate"
          />
        </div>
      </div>
      <EventContacts
        v-if="app.userStatus === 'ready' && app.user?.is_authenticated"
        :event-id="event.id"
      />
      <div class="row">
        <div class="col-12 bg-secondary q-mb-md">
          <h2 class="heading-background">{{ $t('competition.title', 2) }}</h2>
        </div>
        <div class="col-12">
          <CompetitionList :event-id="event.id" :revision="competitionRevision" />
        </div>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import axios from 'axios'
import { Notify } from 'quasar'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

import eventsAPI, { type EventPatch } from '@/services/kiti/events'
import type { components } from '@/services/kiti/schema'
import { useAppStore } from '@/stores/app'
import CompetitionList from './CompetitionList.vue'
import EventInformationBasic from './EventInformationBasic.vue'
import EventInformationManagement from './EventInformationManagement.vue'
import EventContacts from './EventContacts.vue'

type Event = components['schemas']['Event']

const { t } = useI18n()
const route = useRoute()
const app = useAppStore()
const loading = ref(true)
const error = ref<'error_404' | 'error_loading' | null>(null)
const event = ref<Event | null>(null)
const saving = ref(false)
const competitionRevision = ref(0)

function showUnknownLoadError() {
  Notify.create({
    color: 'negative',
    position: 'top',
    message: t('error_loading'),
    icon: 'report_problem',
  })
  error.value = 'error_loading'
}

onMounted(async () => {
  try {
    const routeId = route.params.id
    const id = typeof routeId === 'string' ? Number(routeId) : Number.NaN
    if (!Number.isInteger(id) || id < 1) {
      showUnknownLoadError()
      return
    }
    const res = await eventsAPI.getEvent(id)
    event.value = res.data
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 404) {
      error.value = 'error_404'
    } else {
      showUnknownLoadError()
    }
  } finally {
    loading.value = false
  }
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
  if (!event.value || !canManageStatus.value || !app.editMode || saving.value) return
  saving.value = true
  try {
    const res = await eventsAPI.patchEvent(Number(updated.id), updated)
    event.value = res.data
    competitionRevision.value++
  } catch (err) {
    if (axios.isAxiosError(err) && [401, 403].includes(err.response?.status ?? 0)) {
      Notify.create({
        color: 'negative',
        position: 'top',
        message: t('error_update_no_permission'),
        icon: 'report_problem',
      })
    } else {
      Notify.create({
        color: 'negative',
        position: 'top',
        message: t('error_loading'),
        icon: 'report_problem',
      })
    }
  } finally {
    saving.value = false
  }
}
</script>
