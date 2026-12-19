<template>
  <section aria-labelledby="add-contact-heading">
    <h3 id="add-contact-heading">{{ $t('contact.add') }}</h3>
    <form class="contact-form" role="search" @submit.prevent="searchAthletes">
      <label>
        {{ $t('athlete_page.search_label') }}
        <input v-model="search" :disabled="saving" />
      </label>
      <label>
        {{ $t('competition.sport') }}
        <select v-model.number="sport" :disabled="saving || sportsLoading">
          <option :value="0">{{ $t('competition.all_sports') }}</option>
          <option v-for="item in sports" :key="item.id" :value="item.id">{{ item.name }}</option>
        </select>
      </label>
      <p v-if="sportsLoading" aria-live="polite" aria-atomic="true">
        {{ $t('competition.loading_sports') }}
      </p>
      <div v-if="sportsError" role="alert">
        {{ $t('competition.sports_error') }}
        <q-btn flat :label="$t('retry')" @click="loadSports" />
      </div>
      <div class="row q-gutter-sm">
        <q-btn
          type="submit"
          outline
          :disable="saving || (!search.trim() && !sport)"
          :label="$t('search')"
        />
      </div>
    </form>
    <div v-if="searched" :aria-busy="searchLoading">
      <p v-if="searchLoading" aria-live="polite" aria-atomic="true">
        {{ $t('athlete_page.loading') }}
      </p>
      <div v-else-if="searchError" role="alert">
        {{ $t('error_loading') }}
        <q-btn flat :label="$t('retry')" @click="loadAthletes" />
      </div>
      <p v-else-if="athletes.length === 0" aria-live="polite" aria-atomic="true">
        {{ $t('athlete_page.empty') }}
      </p>
      <template v-else>
        <p aria-live="polite" aria-atomic="true">{{ $t('stats.count', { count }) }}</p>
        <ul>
          <li v-for="athlete in athletes" :key="athlete.id">
            <q-btn
              flat
              class="athlete-choice"
              :label="`${athlete.first_name} ${athlete.last_name} (${athlete.sport_id})`"
              @click="selectAthlete(athlete)"
            />
            <!-- The schema marks it required, but athletes may have no organization. -->
            {{ athlete.organization_info?.name }}
            <span
              v-for="merit in athlete.info?.filter((item) => item.type === 'merit')"
              :key="merit.id"
            >
              {{ merit.value }}
            </span>
          </li>
        </ul>
        <div v-if="count > pageSize" class="row q-gutter-sm q-mb-md">
          <q-btn flat :label="$t('stats.previous')" :disable="page === 1" @click="changePage(-1)" />
          <span aria-live="polite" aria-atomic="true">{{
            $t('stats.page', { page, total: Math.ceil(count / pageSize) })
          }}</span>
          <q-btn
            flat
            :label="$t('stats.next')"
            :disable="page * pageSize >= count"
            @click="changePage(1)"
          />
        </div>
      </template>
    </div>
    <form class="contact-form" @submit.prevent="save">
      <label>
        {{ $t('contact.type') }}
        <select v-model="form.type" required :disabled="saving">
          <option value="" disabled>{{ $t('contact.choose_type') }}</option>
          <option v-for="type in types" :key="type" :value="type">
            {{ $t(`contact.${type}`) }}
          </option>
        </select>
      </label>
      <p v-if="selected">{{ $t('contact.selected_athlete', { id: selected.sport_id }) }}</p>
      <label
        >{{ $t('results.first_name') }}
        <input
          v-model="form.first_name"
          required
          maxlength="100"
          :readonly="!!selected"
          :disabled="saving"
      /></label>
      <label
        >{{ $t('results.last_name') }}
        <input
          v-model="form.last_name"
          required
          maxlength="100"
          :readonly="!!selected"
          :disabled="saving"
      /></label>
      <label
        >{{ $t('contact.email') }} <input v-model="form.email" type="email" :disabled="saving"
      /></label>
      <label
        >{{ $t('contact.phone') }}
        <input v-model="form.phone" type="tel" maxlength="17" :disabled="saving"
      /></label>
      <div v-if="saveError" role="alert">
        {{ $t(saveError) }}
        <ul v-if="validationErrors.length">
          <li v-for="message in validationErrors" :key="message">{{ message }}</li>
        </ul>
      </div>
      <p v-if="saved" aria-live="polite" aria-atomic="true">{{ $t('contact.created') }}</p>
      <p v-if="saving" aria-live="polite" aria-atomic="true">{{ $t('contact.saving') }}</p>
      <div class="row q-gutter-sm">
        <q-btn type="submit" color="primary" :disable="saving" :label="$t('contact.add')" />
        <q-btn
          type="button"
          outline
          :disable="saving"
          :label="$t('contact.clear')"
          @click="reset"
        />
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
import axios from 'axios'
import { onUnmounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { getAthletes, type Athlete, type AthleteQuery } from '@/services/kiti/athletes'
import { getSports } from '@/services/kiti/competitions'
import eventsAPI from '@/services/kiti/events'
import type { components } from '@/services/kiti/schema'

const props = defineProps<{ eventId: number }>()
const emit = defineEmits<{ created: [] }>()
const { t, locale } = useI18n()
type ContactType = components['schemas']['EventContactTypeEnum']
const types: ContactType[] = [
  'contact',
  'manager',
  'chiefjudge',
  'chiefrange',
  'technical',
  'range',
]
const form = reactive<{
  type: ContactType | ''
  first_name: string
  last_name: string
  email: string
  phone: string
}>({ type: '', first_name: '', last_name: '', email: '', phone: '' })
const selected = ref<Athlete | null>(null)
const search = ref('')
const sport = ref(0)
const sports = ref<components['schemas']['Sport'][]>([])
const sportsLoading = ref(false)
const sportsError = ref(false)
const query = ref<AthleteQuery | null>(null)
const searched = ref(false)
const athletes = ref<Athlete[]>([])
const page = ref(1)
const pageSize = 20
const count = ref(0)
const searchLoading = ref(false)
const searchError = ref(false)
const saving = ref(false)
const saved = ref(false)
const saveError = ref('')
const validationErrors = ref<string[]>([])
let generation = 0
let searchGeneration = 0
let sportsGeneration = 0

async function loadSports() {
  const request = ++sportsGeneration
  sportsLoading.value = true
  sportsError.value = false
  try {
    const data = await getSports()
    if (request === sportsGeneration) sports.value = data
  } catch {
    if (request === sportsGeneration) sportsError.value = true
  } finally {
    if (request === sportsGeneration) sportsLoading.value = false
  }
}

async function loadAthletes() {
  if (!query.value) return
  const request = ++searchGeneration
  searchLoading.value = true
  searchError.value = false
  try {
    const data = await getAthletes({ ...query.value, page: page.value })
    if (request !== searchGeneration) return
    athletes.value = data.results
    count.value = data.count
  } catch {
    if (request === searchGeneration) searchError.value = true
  } finally {
    if (request === searchGeneration) searchLoading.value = false
  }
}

function searchAthletes() {
  if (!search.value.trim() && !sport.value) return
  query.value = {
    search: search.value.trim(),
    limit: pageSize,
    ...(sport.value ? { sport: sport.value, info: 'merit' } : {}),
  }
  page.value = 1
  searched.value = true
  void loadAthletes()
}

function changePage(step: number) {
  page.value += step
  void loadAthletes()
}

function selectAthlete(athlete: Athlete) {
  selected.value = athlete
  form.first_name = athlete.first_name
  form.last_name = athlete.last_name
  searched.value = false
  searchGeneration++
}

function reset() {
  Object.assign(form, { type: '', first_name: '', last_name: '', email: '', phone: '' })
  selected.value = null
  searchGeneration++
  search.value = ''
  sport.value = 0
  query.value = null
  searched.value = false
  searchLoading.value = false
  athletes.value = []
  count.value = 0
  page.value = 1
  saved.value = false
  saveError.value = ''
  validationErrors.value = []
}

async function save() {
  if (saving.value || !form.type) return
  const request = generation
  saving.value = true
  saved.value = false
  saveError.value = ''
  validationErrors.value = []
  try {
    await eventsAPI.createEventContact({
      event: props.eventId,
      type: form.type,
      athlete: selected.value?.id ?? null,
      first_name: form.first_name,
      last_name: form.last_name,
      email: form.email,
      phone: form.phone,
    })
    if (request !== generation) return
    reset()
    saved.value = true
    emit('created')
  } catch (error) {
    if (request !== generation) return
    saveError.value = contactSaveError(error)
    validationErrors.value = contactValidationErrors(error)
  } finally {
    if (request === generation) saving.value = false
  }
}

function contactSaveError(error: unknown) {
  const denied = axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)
  return denied ? 'contact.denied' : 'contact.save_error'
}

function contactValidationErrors(error: unknown): string[] {
  if (
    !axios.isAxiosError(error) ||
    error.response?.status !== 400 ||
    !error.response.data ||
    typeof error.response.data !== 'object' ||
    Array.isArray(error.response.data)
  ) {
    return []
  }
  const labels: Record<string, string> = {
    type: 'contact.type',
    first_name: 'results.first_name',
    last_name: 'results.last_name',
    email: 'contact.email',
    phone: 'contact.phone',
  }
  return Object.entries(error.response.data).flatMap(([field, messages]) =>
    (Array.isArray(messages) ? messages : [messages])
      .filter((message): message is string => typeof message === 'string')
      .map((message) => (labels[field] ? `${t(labels[field])}: ${message}` : message)),
  )
}

watch(
  () => props.eventId,
  () => {
    generation++
    searchGeneration++
    reset()
    saving.value = false
    searched.value = false
    void loadSports()
  },
  { immediate: true },
)
watch(locale, () => {
  void loadSports()
  if (searched.value) void loadAthletes()
})
onUnmounted(() => {
  generation++
  searchGeneration++
  sportsGeneration++
})
</script>

<style scoped>
.contact-form {
  display: grid;
  gap: 1rem;
  max-width: 48rem;
  margin-bottom: 1rem;
}
.contact-form label {
  display: grid;
  gap: 0.25rem;
}
.contact-form input,
.contact-form select {
  color: inherit;
  background: transparent;
  border: 1px solid currentColor;
  border-radius: 4px;
  min-height: 2.75rem;
  padding: 0.5rem;
  width: 100%;
}
li {
  overflow-wrap: anywhere;
}
:deep(.athlete-choice .q-btn__content) {
  white-space: normal;
  overflow-wrap: anywhere;
}
</style>
