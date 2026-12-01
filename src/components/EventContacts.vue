<template>
  <section :aria-labelledby="headingId" :aria-busy="loading">
    <div class="bg-secondary q-mb-md">
      <h2 :id="headingId" class="heading-background">{{ $t('contact.title') }}</h2>
    </div>
    <p>{{ $t('contact.visibility') }}</p>
    <p v-if="loading" role="status">{{ $t('contact.loading') }}</p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t('error_loading') }}
      <template #action>
        <q-btn flat :label="$t('retry')" @click="loadContacts" />
      </template>
    </q-banner>
    <p v-else-if="contacts.length === 0" role="status">{{ $t('contact.empty') }}</p>
    <ul v-else class="contact-list">
      <li v-for="contact in contacts" :key="contact.id" class="contact-item">
        <strong>
          <router-link
            v-if="contact.athlete"
            class="contact-athlete-link"
            :to="{ name: 'athlete-details', params: { id: contact.athlete } }"
          >
            {{ contact.first_name }} {{ contact.last_name }}
          </router-link>
          <template v-else>{{ contact.first_name }} {{ contact.last_name }}</template>
        </strong>
        <dl>
          <dt>{{ $t('contact.type') }}</dt>
          <dd>{{ $t(`contact.${contact.type}`) }}</dd>
          <template v-if="contact.athlete_info?.sport_id">
            <dt>{{ $t('contact.sport_id') }}</dt>
            <dd>{{ contact.athlete_info.sport_id }}</dd>
          </template>
          <template v-if="contact.email">
            <dt>{{ $t('contact.email') }}</dt>
            <dd>{{ contact.email }}</dd>
          </template>
          <template v-if="contact.phone">
            <dt>{{ $t('contact.phone') }}</dt>
            <dd>{{ contact.phone }}</dd>
          </template>
          <template v-if="contact.athlete_info?.info?.some((info) => info.type === 'merit')">
            <dt>{{ $t('contact.merits') }}</dt>
            <dd
              v-for="merit in contact.athlete_info.info.filter((info) => info.type === 'merit')"
              :key="merit.id"
            >
              {{ merit.value }}
            </dd>
          </template>
        </dl>
      </li>
    </ul>
    <div v-if="count > pageSize" class="row q-gutter-sm q-mb-md">
      <q-btn
        flat
        :label="$t('contact.previous')"
        :disable="loading || offset === 0"
        @click="changePage(-1)"
      />
      <span class="self-center" role="status">
        {{
          $t('contact.page', { page: offset / pageSize + 1, total: Math.ceil(count / pageSize) })
        }}
      </span>
      <q-btn
        flat
        :label="$t('contact.next')"
        :disable="loading || offset + pageSize >= count"
        @click="changePage(1)"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, watch, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import eventsAPI from '@/services/kiti/events'
import type { components } from '@/services/kiti/schema'

const props = defineProps<{ eventId: number }>()
const { locale } = useI18n()
const pageSize = 20
const headingId = 'event-contacts-heading'
const contacts = ref<components['schemas']['EventContact'][]>([])
const loading = ref(false)
const error = ref(false)
const offset = ref(0)
const count = ref(0)
let latestRequest = 0

async function loadContacts() {
  const request = ++latestRequest
  loading.value = true
  error.value = false
  try {
    const result = await eventsAPI.getEventContacts({
      event: props.eventId,
      limit: pageSize,
      offset: offset.value,
    })
    if (request !== latestRequest) return
    contacts.value = result.results
    count.value = result.count
  } catch {
    if (request !== latestRequest) return
    contacts.value = []
    error.value = true
  } finally {
    if (request === latestRequest) loading.value = false
  }
}

function changePage(direction: -1 | 1) {
  offset.value += direction * pageSize
  void loadContacts()
}

watch(
  () => props.eventId,
  () => {
    offset.value = 0
    count.value = 0
    contacts.value = []
    void loadContacts()
  },
  { immediate: true },
)
watch(locale, () => void loadContacts(), { flush: 'sync' })
onUnmounted(() => {
  latestRequest++
})
</script>

<style scoped>
.contact-list {
  list-style: none;
  padding: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
}

.contact-item {
  min-width: 0;
  overflow-wrap: anywhere;
}

.contact-athlete-link {
  color: inherit;
}

.contact-item dl {
  margin: 0.5rem 0 0;
}

dd {
  margin: 0 0 0.5rem;
  overflow-wrap: anywhere;
}

@media (min-width: 600px) {
  .contact-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1024px) {
  .contact-list {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
