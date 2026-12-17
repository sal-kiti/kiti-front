<template>
  <q-page padding :aria-busy="loading || saving">
    <q-breadcrumbs class="q-mb-md">
      <q-breadcrumbs-el :label="$t('event.title', 2)" to="/events" />
      <q-breadcrumbs-el
        v-if="competition?.event && competition.event_info"
        :label="competition.event_info.name"
        :to="{ name: 'event-details', params: { id: competition.event } }"
      />
      <q-breadcrumbs-el :label="competition?.name || '-'" />
    </q-breadcrumbs>
    <p v-if="loading" aria-live="polite" aria-atomic="true">
      {{ $t('competition.loading_detail') }}
    </p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t(error) }}
      <template v-if="retryable" #action>
        <q-btn flat :label="$t('retry')" @click="loadCompetition" />
      </template>
    </q-banner>
    <q-banner v-if="saveError" class="text-negative q-mb-md" role="alert">
      {{ $t(saveError) }}
    </q-banner>
    <template v-if="!loading && !error && competition">
      <h1>{{ competition.name }}</h1>
      <q-btn
        v-if="
          app.userStatus === 'ready' &&
          app.user?.is_authenticated &&
          app.editMode &&
          competition.permissions?.update &&
          competition.event
        "
        :to="{ name: 'competition-edit', params: { id: competition.id } }"
        outline
        :label="$t('competition.edit')"
        class="q-mb-md"
      />
      <q-btn
        v-if="
          app.userStatus === 'ready' &&
          app.user?.is_authenticated &&
          app.editMode &&
          competition.permissions?.update
        "
        :to="{ name: 'result-import', params: { id: competition.id } }"
        outline
        :label="$t('result_import.title')"
        class="q-mb-md q-ml-sm"
      />
      <q-btn
        v-if="canAdmin"
        outline
        :href="legacyAdminUrl('competition', String(competition.id))"
        :label="$t('athlete_page.admin')"
        :aria-label="$t('athlete_page.admin_for', { name: competition.name })"
        class="q-mb-md q-ml-sm"
      />
      <q-btn
        v-if="canAdmin"
        outline
        :href="legacyAdminUrl('competition', String(competition.id), true)"
        :label="$t('change_log')"
        class="q-mb-md q-ml-sm"
      />
      <div class="bg-secondary q-mb-md">
        <h2 class="heading-background">{{ $t('competition.info') }}</h2>
      </div>
      <dl class="competition-details">
        <div v-if="competition.description" class="description">
          <dt>{{ $t('description') }}</dt>
          <dd>{{ competition.description }}</dd>
        </div>
        <div>
          <dt>{{ $t('date') }}</dt>
          <dd><EventDateRange :start="competition.date_start" :end="competition.date_end" /></dd>
        </div>
        <div v-if="competition.event && competition.event_info">
          <dt>{{ $t('event.title', 1) }}</dt>
          <dd>
            <router-link
              class="internal-link"
              :to="{ name: 'event-details', params: { id: competition.event } }"
            >
              {{ competition.event_info.name }}
            </router-link>
          </dd>
        </div>
        <div>
          <dt>{{ $t('competition.type') }}</dt>
          <dd>{{ competition.type_info.name }}</dd>
        </div>
        <div>
          <dt>{{ $t('competition.level') }}</dt>
          <dd>{{ competition.level_info.name }}</dd>
        </div>
        <div v-if="competition.organization_info">
          <dt>{{ $t('organizer') }}</dt>
          <dd>{{ competition.organization_info.name }}</dd>
        </div>
        <div>
          <dt>{{ $t('location') }}</dt>
          <dd>{{ competition.location }}</dd>
        </div>
        <template v-if="canViewStatus">
          <div v-if="competition.locked !== undefined">
            <dt>{{ $t('locked') }}</dt>
            <dd>
              <q-toggle
                v-if="canEditStatus"
                :model-value="competition.locked"
                :disable="saving"
                :checked-icon="matLock"
                :unchecked-icon="matLockOpen"
                color="black"
                :aria-label="$t('locked')"
                @update:model-value="updateStatus('locked', $event)"
              />
              <span v-else>{{ $t(competition.locked ? 'locked' : 'competition.unlocked') }}</span>
            </dd>
          </div>
          <div v-if="competition.approved !== undefined">
            <dt>{{ $t('approved') }}</dt>
            <dd>
              <q-toggle
                v-if="canEditStatus"
                :model-value="competition.approved"
                :disable="saving"
                :checked-icon="matCheck"
                :unchecked-icon="matClear"
                color="green"
                :aria-label="$t('approved')"
                @update:model-value="updateStatus('approved', $event)"
              />
              <span v-else>{{ $t(competition.approved ? 'yes' : 'no') }}</span>
            </dd>
          </div>
          <div v-if="competition.public !== undefined">
            <dt>{{ $t('competition.visibility') }}</dt>
            <dd>
              <q-toggle
                v-if="canEditStatus"
                :model-value="competition.public"
                :disable="saving"
                :checked-icon="matVisibility"
                :unchecked-icon="matClear"
                color="green"
                :aria-label="$t('published')"
                @update:model-value="updateStatus('public', $event)"
              />
              <span v-else>{{
                $t(competition.public ? 'competition.public' : 'competition.hidden')
              }}</span>
            </dd>
          </div>
        </template>
        <div v-if="canViewTrial && competition.trial !== undefined">
          <dt>{{ $t('competition.trial') }}</dt>
          <dd>
            <q-toggle
              v-if="canEditStatus"
              :model-value="competition.trial"
              :disable="saving"
              :checked-icon="matCheck"
              :unchecked-icon="matClear"
              color="green"
              :aria-label="$t('competition.trial')"
              @update:model-value="updateStatus('trial', $event)"
            />
            <span v-else>{{ $t(competition.trial ? 'yes' : 'no') }}</span>
          </dd>
        </div>
      </dl>
      <CompetitionResults
        :competition-id="competition.id"
        :layout-type="competition.layout ?? 1"
        :competition-name="competition.name"
        :sport-id="competition.type_info.sport ?? null"
        :organization-id="competition.organization"
        :competition-locked="competition.locked ?? false"
        :area-competition="competition.level_info.area_competition ?? false"
        :can-update="competition.permissions?.update === true"
      />
    </template>
  </q-page>
</template>

<script setup lang="ts">
import {
  matCheck,
  matClear,
  matLock,
  matLockOpen,
  matVisibility,
} from '@quasar/extras/material-icons'
import axios from 'axios'
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import EventDateRange from '@/components/EventDateRange.vue'
import CompetitionResults from '@/components/CompetitionResults.vue'
import { getCompetition, patchCompetitionStatus } from '@/services/kiti/competitions'
import { useAppStore } from '@/stores/app'
import { legacyAdminUrl } from '@/utils/url'

const route = useRoute()
const { locale } = useI18n()
const app = useAppStore()
const competition = ref<Awaited<ReturnType<typeof getCompetition>> | null>(null)
const loading = ref(false)
const error = ref<'error_404' | 'error_loading' | null>(null)
const retryable = ref(false)
const saving = ref(false)
const saveError = ref<'competition.update_denied' | 'competition.update_failed' | null>(null)
const canViewTrial = computed(
  () => app.userStatus === 'ready' && app.user.is_authenticated && app.user.is_staff,
)
const canAdmin = computed(
  () =>
    app.userStatus === 'ready' &&
    app.user.is_authenticated &&
    app.user.is_staff &&
    app.editMode &&
    competition.value !== null,
)
const canViewStatus = computed(() => {
  const user = app.user
  const current = competition.value
  if (app.userStatus !== 'ready' || !user.is_authenticated || !current) return false
  return (
    canViewTrial.value ||
    (current.organization !== null && !!user.area_manager?.includes(current.organization)) ||
    (current.type_info.sport != null && !!user.sport_manager?.includes(current.type_info.sport))
  )
})
const canEditStatus = computed(
  () => canViewStatus.value && app.editMode && competition.value?.permissions?.update === true,
)
let latestRequest = 0
let localeReloadPending = false

async function loadCompetition() {
  const request = ++latestRequest
  const routeId = route.params.id
  const id = typeof routeId === 'string' && /^\d+$/.test(routeId) ? Number(routeId) : Number.NaN
  competition.value = null
  error.value = null
  retryable.value = false
  loading.value = true
  try {
    if (!Number.isSafeInteger(id) || id < 1) {
      error.value = 'error_404'
      return
    }
    const result = await getCompetition(id)
    if (request === latestRequest) competition.value = result
  } catch (err) {
    if (request !== latestRequest) return
    if (axios.isAxiosError(err) && err.response?.status === 404) {
      error.value = 'error_404'
    } else {
      error.value = 'error_loading'
      retryable.value = true
    }
  } finally {
    if (request === latestRequest) loading.value = false
  }
}

async function updateStatus(field: 'locked' | 'approved' | 'public' | 'trial', value: boolean) {
  const current = competition.value
  if (
    !current ||
    !canEditStatus.value ||
    (field === 'trial' && !canViewTrial.value) ||
    saving.value ||
    loading.value
  )
    return
  const request = latestRequest
  saving.value = true
  saveError.value = null
  try {
    const updated = await patchCompetitionStatus(current.id, { [field]: value })
    if (request === latestRequest) competition.value = updated
  } catch (err) {
    if (request !== latestRequest) return
    saveError.value =
      axios.isAxiosError(err) && [401, 403].includes(err.response?.status ?? 0)
        ? 'competition.update_denied'
        : 'competition.update_failed'
  } finally {
    if (request === latestRequest) {
      saving.value = false
      if (localeReloadPending) {
        localeReloadPending = false
        void loadCompetition()
      }
    }
  }
}

watch(
  () => route.params.id,
  () => {
    localeReloadPending = false
    saving.value = false
    saveError.value = null
    void loadCompetition()
  },
  { immediate: true, flush: 'sync' },
)
watch(
  locale,
  () => {
    if (saving.value) localeReloadPending = true
    else void loadCompetition()
  },
  { flush: 'sync' },
)
onUnmounted(() => {
  latestRequest++
  localeReloadPending = false
})
</script>

<style scoped>
.competition-details {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.competition-details > div {
  min-width: 0;
  overflow-wrap: anywhere;
}

.competition-details .description {
  grid-column: 1 / -1;
}

dt {
  font-size: 1.25rem;
  font-weight: 500;
}

dd {
  margin: 0;
}

@media (min-width: 1024px) {
  .competition-details {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
