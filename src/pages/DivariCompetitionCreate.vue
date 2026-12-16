<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { createDivariCompetition } from '@/services/kiti/divari'
import { getManagedOrganizations, type Organization } from '@/services/kiti/info'
import { saveErrorMessages } from '@/utils/apiErrors'

const router = useRouter()
const { t } = useI18n()
const organizations = ref<Organization[]>([])
const organization = ref('')
const date = ref('')
const loading = ref(true)
const saving = ref(false)
const loadError = ref(false)
const saveErrors = ref<string[]>([])

async function load() {
  loading.value = true
  loadError.value = false
  try {
    organizations.value = await getManagedOrganizations()
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

async function submit() {
  saving.value = true
  saveErrors.value = []
  try {
    const created = await createDivariCompetition({
      organization: organization.value,
      date: date.value,
    })
    await router.push({ name: 'divari-import', params: { id: created.id } })
  } catch (error) {
    saveErrors.value = saveErrorMessages(
      error,
      t('divari.create_denied'),
      t('divari.create_failed'),
    )
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <q-page class="q-pa-md" :aria-busy="loading || saving">
    <h1 class="text-h4">{{ t('divari.competition_add') }}</h1>
    <q-banner v-if="loadError" class="bg-negative text-white" role="alert">
      {{ t('error_loading') }}
      <template #action>
        <q-btn flat :label="t('retry')" @click="load" />
      </template>
    </q-banner>
    <q-banner v-if="saveErrors.length" class="bg-negative text-white" role="alert">
      <ul class="q-my-none q-pl-md">
        <li v-for="message in saveErrors" :key="message">{{ message }}</li>
      </ul>
    </q-banner>
    <q-inner-loading :showing="loading">
      <q-spinner size="32px" :label="t('divari.loading')" />
    </q-inner-loading>
    <p v-if="!loading && !loadError && organizations.length === 0">
      {{ t('divari.no_organizations') }}
    </p>
    <form v-else-if="!loading && !loadError" class="q-mt-md" @submit.prevent="submit">
      <q-select
        v-model="organization"
        outlined
        emit-value
        map-options
        :options="organizations"
        option-value="name"
        option-label="name"
        :label="t('organizer')"
        required
      />
      <q-input v-model="date" outlined type="date" :label="t('date')" required class="q-mt-md" />
      <q-btn
        type="submit"
        color="primary"
        :label="t('divari.create_submit')"
        :loading="saving"
        :disable="!organization || !date"
        class="q-mt-md"
      />
    </form>
  </q-page>
</template>
