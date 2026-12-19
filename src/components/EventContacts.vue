<template>
  <section :aria-labelledby="headingId" :aria-busy="loading">
    <div class="bg-secondary q-mb-md">
      <h2 :id="headingId" class="heading-background">{{ $t('contact.title') }}</h2>
    </div>
    <p>{{ $t('contact.visibility') }}</p>
    <p v-if="loading" aria-live="polite" aria-atomic="true">{{ $t('contact.loading') }}</p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t('error_loading') }}
      <template #action>
        <q-btn flat :label="$t('retry')" @click="loadContacts" />
      </template>
    </q-banner>
    <p v-else-if="contacts.length === 0" aria-live="polite" aria-atomic="true">
      {{ $t('contact.empty') }}
    </p>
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
        <q-btn
          v-if="canManage"
          outline
          :disable="deleting"
          :label="$t('contact.remove')"
          :aria-label="
            $t('contact.remove_named', { name: `${contact.first_name} ${contact.last_name}` })
          "
          @click="pendingDelete = contact"
        />
      </li>
    </ul>
    <div v-if="count > pageSize" class="row q-gutter-sm q-mb-md">
      <q-btn
        flat
        :label="$t('contact.previous')"
        :disable="loading || offset === 0"
        @click="changePage(-1)"
      />
      <span class="self-center" aria-live="polite" aria-atomic="true">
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
    <fieldset v-if="pendingDelete && canManage" class="native-fieldset">
      <legend class="visually-hidden">{{ $t('contact.confirm_remove') }}</legend>
      <p>
        {{
          $t('contact.confirm_remove_named', {
            name: `${pendingDelete.first_name} ${pendingDelete.last_name}`,
          })
        }}
      </p>
      <q-btn
        color="negative"
        :disable="deleting"
        :label="$t('contact.remove')"
        @click="deleteContact"
      />
      <q-btn flat :disable="deleting" :label="$t('contact.cancel')" @click="pendingDelete = null" />
    </fieldset>
    <q-banner v-if="deleteError" role="alert" class="text-negative">{{ $t(deleteError) }}</q-banner>
    <p v-if="deleting" aria-live="polite" aria-atomic="true">{{ $t('contact.removing') }}</p>
    <q-banner v-if="permissionError" role="alert" class="text-negative">
      {{ $t('contact.permission_error') }}
      <template #action><q-btn flat :label="$t('retry')" @click="loadPermission" /></template>
    </q-banner>
    <template v-if="canManage">
      <div v-if="showForm" ref="formContainer">
        <EventContactForm :event-id="eventId" @created="contactCreated" />
        <q-btn class="q-my-md" flat :label="$t('contact.close_form')" @click="closeForm" />
      </div>
      <q-btn
        v-else
        ref="addButton"
        class="q-mb-md"
        outline
        :label="$t('contact.add')"
        @click="openForm"
      />
    </template>
  </section>
</template>

<script setup lang="ts">
import axios from 'axios'
import { computed, nextTick, ref, useTemplateRef, watch, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import eventsAPI from '@/services/kiti/events'
import { getManagedOrganizations } from '@/services/kiti/info'
import type { components } from '@/services/kiti/schema'
import { useAppStore } from '@/stores/app'
import EventContactForm from './EventContactForm.vue'

const props = defineProps<{ eventId: number; event?: components['schemas']['Event'] }>()
const { locale } = useI18n()
const app = useAppStore()
const pageSize = 20
const headingId = 'event-contacts-heading'
const contacts = ref<components['schemas']['EventContact'][]>([])
const loading = ref(false)
const error = ref(false)
const offset = ref(0)
const count = ref(0)
let latestRequest = 0
let permissionRequest = 0
const managedOrganization = ref(false)
const permissionError = ref(false)
const pendingDelete = ref<components['schemas']['EventContact'] | null>(null)
const deleting = ref(false)
const deleteError = ref('')
const showForm = ref(false)
const formContainer = useTemplateRef<HTMLElement>('formContainer')
const addButton = useTemplateRef<{ $el: HTMLElement }>('addButton')
const canManage = computed(() => {
  const event = props.event
  const user = app.user
  if (!event || !app.editMode || app.userStatus !== 'ready' || !user?.is_authenticated) return false
  if (user.is_staff || user.is_superuser) return true
  return (
    managedOrganization.value &&
    (user.area_manager?.includes(event.organization) === true || event.locked === false)
  )
})

async function loadPermission() {
  const request = ++permissionRequest
  managedOrganization.value = false
  permissionError.value = false
  if (!props.event || !app.editMode || app.userStatus !== 'ready' || !app.user?.is_authenticated)
    return
  if (app.user.is_staff || app.user.is_superuser) return
  try {
    const organizations = await getManagedOrganizations(true)
    if (request === permissionRequest) {
      managedOrganization.value = organizations.some(
        (item) => item.id === props.event?.organization,
      )
    }
  } catch {
    if (request === permissionRequest) permissionError.value = true
  }
}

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

async function openForm() {
  showForm.value = true
  await nextTick()
  formContainer.value?.querySelector('input')?.focus()
}

async function closeForm() {
  showForm.value = false
  await nextTick()
  addButton.value?.$el.focus()
}

function contactCreated() {
  offset.value = 0
  void loadContacts()
}

async function deleteContact() {
  const contact = pendingDelete.value
  if (!contact || !canManage.value || deleting.value) return
  const eventId = props.eventId
  deleting.value = true
  deleteError.value = ''
  try {
    await eventsAPI.deleteEventContact(contact.id)
    if (eventId !== props.eventId) return
    pendingDelete.value = null
    if (contacts.value.length === 1 && offset.value > 0) offset.value -= pageSize
    await loadContacts()
  } catch (error) {
    if (eventId !== props.eventId) return
    deleteError.value =
      axios.isAxiosError(error) && [401, 403, 404].includes(error.response?.status ?? 0)
        ? 'contact.denied'
        : 'contact.remove_error'
  } finally {
    deleting.value = false
  }
}

watch(
  () => props.eventId,
  () => {
    pendingDelete.value = null
    showForm.value = false
    deleteError.value = ''
    offset.value = 0
    count.value = 0
    contacts.value = []
    void loadContacts()
  },
  { immediate: true },
)
watch(locale, () => void loadContacts(), { flush: 'sync' })
watch(canManage, (manageable) => {
  if (!manageable) showForm.value = false
})
watch(
  [
    () => props.event?.id,
    () => props.event?.organization,
    () => app.editMode,
    () => app.userStatus,
    () => app.user,
  ],
  () => void loadPermission(),
  { immediate: true },
)
onUnmounted(() => {
  latestRequest++
  permissionRequest++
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
