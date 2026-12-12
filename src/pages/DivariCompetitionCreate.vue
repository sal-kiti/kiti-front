<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { createDivariCompetition } from '@/services/kiti/divari'
import { getManagedOrganizations, type Organization } from '@/services/kiti/info'

const router = useRouter()
const { t } = useI18n()
const organizations = ref<Organization[]>([])
const organization = ref('')
const date = ref('')
const loading = ref(true)
const saving = ref(false)
const error = ref(false)

async function load() {
  loading.value = true
  error.value = false
  try {
    organizations.value = await getManagedOrganizations()
  } catch {
    error.value = true
  } finally {
    loading.value = false
  }
}

async function submit() {
  saving.value = true
  error.value = false
  try {
    const created = await createDivariCompetition({
      organization: organization.value,
      date: date.value,
    })
    await router.push({ name: 'divari-import', params: { id: created.id } })
  } catch {
    error.value = true
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <q-page class="q-pa-md" :aria-busy="loading || saving">
    <h1 class="text-h4">{{ t('divari.competition_add') }}</h1>
    <q-banner v-if="error" class="bg-negative text-white" role="alert">
      {{ t('error_loading') }}
    </q-banner>
    <q-inner-loading :showing="loading">
      <q-spinner size="32px" :label="t('divari.loading')" />
    </q-inner-loading>
    <form v-if="!loading && !error" @submit.prevent="submit">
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
        :label="t('submit')"
        :loading="saving"
        :disable="!organization || !date"
        class="q-mt-md"
      />
    </form>
  </q-page>
</template>
