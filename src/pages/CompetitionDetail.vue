<template>
  <q-page padding :aria-busy="loading">
    <q-breadcrumbs class="q-mb-md">
      <q-breadcrumbs-el :label="$t('event.title', 2)" to="/events" />
      <q-breadcrumbs-el
        v-if="competition?.event && competition.event_info"
        :label="competition.event_info.name"
        :to="{ name: 'event-details', params: { id: competition.event } }"
      />
      <q-breadcrumbs-el :label="competition?.name || '-'" />
    </q-breadcrumbs>
    <p v-if="loading" role="status">{{ $t('competition.loading_detail') }}</p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t(error) }}
      <template v-if="retryable" #action>
        <q-btn flat :label="$t('retry')" @click="loadCompetition" />
      </template>
    </q-banner>
    <template v-else-if="competition">
      <h1>{{ competition.name }}</h1>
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
            <router-link :to="{ name: 'event-details', params: { id: competition.event } }">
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
            <dt>{{ $t('competition.status') }}</dt>
            <dd>{{ $t(competition.locked ? 'locked' : 'competition.unlocked') }}</dd>
          </div>
          <div v-if="competition.approved !== undefined">
            <dt>{{ $t('approved') }}</dt>
            <dd>{{ $t(competition.approved ? 'yes' : 'no') }}</dd>
          </div>
          <div v-if="competition.public !== undefined">
            <dt>{{ $t('competition.visibility') }}</dt>
            <dd>{{ $t(competition.public ? 'competition.public' : 'competition.hidden') }}</dd>
          </div>
        </template>
        <div v-if="canViewTrial && competition.trial !== undefined">
          <dt>{{ $t('competition.trial') }}</dt>
          <dd>{{ $t(competition.trial ? 'yes' : 'no') }}</dd>
        </div>
      </dl>
      <p>{{ $t('competition.unavailable') }}</p>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import axios from 'axios'
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import EventDateRange from '@/components/EventDateRange.vue'
import { getCompetition } from '@/services/kiti/competitions'
import { useAppStore } from '@/stores/app'

const route = useRoute()
const { locale } = useI18n()
const app = useAppStore()
const competition = ref<Awaited<ReturnType<typeof getCompetition>> | null>(null)
const loading = ref(false)
const error = ref<'error_404' | 'error_loading' | null>(null)
const retryable = ref(false)
const canViewTrial = computed(
  () => app.userStatus === 'ready' && app.user.is_authenticated && app.user.is_staff,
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
let latestRequest = 0

async function loadCompetition() {
  const request = ++latestRequest
  const routeId = route.params.id
  const id = typeof routeId === 'string' && /^\d+$/.test(routeId) ? Number(routeId) : NaN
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

watch(() => route.params.id, loadCompetition, { immediate: true, flush: 'sync' })
watch(locale, loadCompetition, { flush: 'sync' })
onUnmounted(() => {
  latestRequest++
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
