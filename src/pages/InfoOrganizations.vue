<template>
  <q-page padding>
    <h1>{{ $t('info_page.organization') }}</h1>
    <p v-if="loading" aria-live="polite" aria-atomic="true">{{ $t('info_page.loading') }}</p>
    <q-banner v-else-if="error" class="text-negative q-mb-md" role="alert">
      {{ $t('error_loading') }}
      <template #action><q-btn flat :label="$t('retry')" @click="load" /></template>
    </q-banner>
    <template v-else>
      <section aria-labelledby="info-clubs">
        <h2 id="info-clubs">{{ $t('info_page.organizations_internal') }}</h2>
        <p v-if="clubs.length === 0" aria-live="polite" aria-atomic="true">
          {{ $t('info_page.no_organizations') }}
        </p>
        <table v-else>
          <caption class="visually-hidden">
            {{
              $t('info_page.organizations_internal')
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">{{ $t('info_page.abbreviation') }}</th>
              <th scope="col">{{ $t('name') }}</th>
              <th scope="col">{{ $t('info_page.area') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in clubs" :key="item.id">
              <td>{{ item.abbreviation }}</td>
              <td>{{ item.name }}</td>
              <td>{{ areaNames(item.areas) }}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section aria-labelledby="info-external">
        <h2 id="info-external">{{ $t('info_page.organizations_external') }}</h2>
        <p v-if="external.length === 0" aria-live="polite" aria-atomic="true">
          {{ $t('info_page.no_organizations') }}
        </p>
        <table v-else>
          <caption class="visually-hidden">
            {{
              $t('info_page.organizations_external')
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">{{ $t('info_page.abbreviation') }}</th>
              <th scope="col">{{ $t('name') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in external" :key="item.id">
              <td>{{ item.abbreviation }}</td>
              <td>{{ item.name }}</td>
            </tr>
          </tbody>
        </table>
      </section>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { getAllOrganizations, getAreas, type Area, type Organization } from '@/services/kiti/info'

const { locale } = useI18n()
const organizations = ref<Organization[]>([])
const areas = ref<Area[]>([])
const loading = ref(false)
const error = ref(false)
let generation = 0

const clubs = computed(() => organizations.value.filter((item) => !item.external))
const external = computed(() => organizations.value.filter((item) => item.external))

function areaNames(ids?: number[]) {
  return (ids ?? [])
    .map((id) => areas.value.find((area) => area.id === id)?.name)
    .filter(Boolean)
    .join(', ')
}

async function load() {
  const request = ++generation
  loading.value = true
  error.value = false
  try {
    const [orgs, areaList] = await Promise.all([getAllOrganizations(), getAreas()])
    if (request === generation) {
      organizations.value = orgs
      areas.value = areaList
    }
  } catch {
    if (request === generation) {
      organizations.value = []
      error.value = true
    }
  } finally {
    if (request === generation) loading.value = false
  }
}

onMounted(load)
watch(locale, load)
</script>

<style scoped lang="scss">
table {
  border-collapse: collapse;
  width: 100%;
  max-width: 50rem;
}
th,
td {
  text-align: left;
  padding: 0.4rem 0.6rem;
  border-bottom: 1px solid currentColor;
}
</style>
