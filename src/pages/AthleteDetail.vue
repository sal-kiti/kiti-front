<template>
  <q-page padding :aria-busy="loading">
    <q-breadcrumbs class="q-mb-md">
      <q-breadcrumbs-el :label="$t('athlete', 2)" to="/athletes" />
      <q-breadcrumbs-el :label="athlete ? `${athlete.first_name} ${athlete.last_name}` : '-'" />
    </q-breadcrumbs>
    <p v-if="loading" aria-live="polite" aria-atomic="true">
      {{ $t('athlete_page.loading_detail') }}
    </p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t(error) }}
      <template v-if="error === 'error_loading'" #action>
        <q-btn flat :label="$t('retry')" @click="load" />
      </template>
    </q-banner>
    <template v-else-if="athlete">
      <h1>{{ athlete.first_name }} {{ athlete.last_name }}</h1>
      <AthleteAdminLink
        :athlete-id="athlete.id"
        :name="`${athlete.first_name} ${athlete.last_name}`"
        class="q-mb-md"
      />
      <div class="bg-secondary q-mb-md">
        <h2 class="heading-background">{{ $t('athlete_page.info') }}</h2>
      </div>
      <dl class="athlete-details">
        <div>
          <dt>{{ $t('results.first_name') }}</dt>
          <dd>{{ athlete.first_name }}</dd>
        </div>
        <div>
          <dt>{{ $t('results.last_name') }}</dt>
          <dd>{{ athlete.last_name }}</dd>
        </div>
        <div v-if="athlete.sport_id">
          <dt>{{ $t('athlete_page.sport_id') }}</dt>
          <dd>{{ athlete.sport_id }}</dd>
        </div>
        <!-- The schema marks it required, but athletes may have no organization. -->
        <div v-if="athlete.organization_info">
          <dt>{{ $t('stats.club') }}</dt>
          <dd>{{ athlete.organization_info.name }}</dd>
        </div>
        <div v-if="licences.length">
          <dt>{{ $t('athlete_page.licences') }}</dt>
          <dd v-for="info in licences" :key="info.id">{{ info.value }}</dd>
        </div>
        <div v-if="merits.length">
          <dt>{{ $t('athlete_page.merits') }}</dt>
          <dd v-for="info in merits" :key="info.id">{{ info.value }}</dd>
        </div>
      </dl>
      <AthleteResults :athlete-id="athlete.id" />
      <AthleteEventContacts
        v-if="app.userStatus === 'ready' && app.user.is_authenticated"
        :athlete-id="athlete.id"
      />
    </template>
  </q-page>
</template>

<script setup lang="ts">
import axios from 'axios'
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AthleteResults from '@/components/AthleteResults.vue'
import AthleteEventContacts from '@/components/AthleteEventContacts.vue'
import AthleteAdminLink from '@/components/AthleteAdminLink.vue'
import { getAthlete, type Athlete } from '@/services/kiti/athletes'
import { useAppStore } from '@/stores/app'

const route = useRoute()
const app = useAppStore()
const { locale } = useI18n()
const athlete = ref<Athlete | null>(null)
const loading = ref(false)
const error = ref<'error_404' | 'error_loading' | null>(null)
let generation = 0

const licences = computed(() => athlete.value?.info.filter((info) => info.type === 'licence') ?? [])
const merits = computed(() => athlete.value?.info.filter((info) => info.type === 'merit') ?? [])

async function load() {
  const request = ++generation
  const routeId = route.params.id
  const id = typeof routeId === 'string' && /^\d+$/.test(routeId) ? Number(routeId) : Number.NaN
  athlete.value = null
  error.value = null
  if (!Number.isSafeInteger(id) || id < 1) {
    error.value = 'error_404'
    return
  }
  loading.value = true
  try {
    const data = await getAthlete(id)
    if (request === generation) athlete.value = data
  } catch (err) {
    if (request !== generation) return
    error.value =
      axios.isAxiosError(err) && err.response?.status === 404 ? 'error_404' : 'error_loading'
  } finally {
    if (request === generation) loading.value = false
  }
}

watch([() => route.params.id, locale], () => void load(), { immediate: true })
onUnmounted(() => {
  generation++
})
</script>

<style scoped>
.athlete-details {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
  gap: 1rem;
}
dt {
  font-weight: bold;
}
dd {
  margin: 0;
}
</style>
