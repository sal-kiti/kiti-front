<template>
  <q-page padding>
    <h1>{{ $t('info_page.sport') }}</h1>

    <p v-if="sports.loading.value" role="status">{{ $t('competition.loading_sports') }}</p>
    <q-banner v-else-if="sports.error.value" class="text-negative q-mb-md" role="alert">
      {{ $t('competition.sports_error') }}
      <template #action><q-btn flat :label="$t('retry')" @click="sports.load" /></template>
    </q-banner>
    <p v-else-if="sports.items.value.length === 0" role="status">
      {{ $t('competition.sports_empty') }}
    </p>

    <div class="sport-selection" role="group" :aria-label="$t('competition.sport')">
      <q-btn
        v-for="item in sports.items.value"
        :key="item.id"
        type="button"
        :outline="sport !== item.id"
        :unelevated="sport === item.id"
        :color="sport === item.id ? 'primary' : undefined"
        :aria-pressed="sport === item.id"
        :label="item.name"
        @click="selectSport(item.id)"
      />
    </div>

    <p v-if="sport === null" role="status">{{ $t('info_page.select_sport') }}</p>
    <template v-else>
      <q-banner
        v-if="categories.error.value || types.error.value"
        class="text-negative"
        role="alert"
      >
        {{ $t('error_loading') }}
        <template #action><q-btn flat :label="$t('retry')" @click="loadSportData" /></template>
      </q-banner>
      <p v-else-if="categories.loading.value || types.loading.value" role="status">
        {{ $t('info_page.loading') }}
      </p>
      <template v-else>
        <section aria-labelledby="info-categories">
          <h2 id="info-categories">{{ $t('info_page.category', 2) }}</h2>
          <p v-if="categories.items.value.length === 0" role="status">
            {{ $t('info_page.no_categories') }}
          </p>
          <table v-else>
            <caption class="visually-hidden">
              {{
                $t('info_page.category', 2)
              }}
            </caption>
            <thead>
              <tr>
                <th scope="col">{{ $t('info_page.abbreviation') }}</th>
                <th scope="col">{{ $t('name') }}</th>
                <th scope="col">{{ $t('info_page.team') }}</th>
                <th scope="col">{{ $t('info_page.gender') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in categories.items.value" :key="item.id">
                <td>{{ item.abbreviation }}</td>
                <td>{{ item.name }}</td>
                <td>{{ yesNo(item.team) }}</td>
                <td>{{ gender(item.gender) }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section aria-labelledby="info-types">
          <h2 id="info-types">{{ $t('info_page.competition_type', 2) }}</h2>
          <p v-if="types.items.value.length === 0" role="status">{{ $t('info_page.no_types') }}</p>
          <table v-else>
            <caption class="visually-hidden">
              {{
                $t('info_page.competition_type', 2)
              }}
            </caption>
            <thead>
              <tr>
                <th scope="col">{{ $t('info_page.abbreviation') }}</th>
                <th scope="col">{{ $t('name') }}</th>
                <th scope="col">{{ $t('info_page.personal') }}</th>
                <th scope="col">{{ $t('info_page.team') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in types.items.value"
                :key="item.id"
                class="clickable-row"
                @click="openType(item.id)"
              >
                <td>{{ item.abbreviation }}</td>
                <td>
                  <router-link
                    class="internal-link"
                    :to="{ name: 'info-competition-type', params: { id: item.id } }"
                    @click.stop
                  >
                    {{ item.name }}
                  </router-link>
                </td>
                <td>{{ yesNo(item.personal) }}</td>
                <td>{{ yesNo(item.team) }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </template>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useReferenceList } from '@/composables/useReferenceList'
import { getSports } from '@/services/kiti/competitions'
import { getCategories, getStatisticsCompetitionTypes } from '@/services/kiti/statistics'

const route = useRoute()
const router = useRouter()
const { t, locale } = useI18n()

const sports = useReferenceList(getSports)
const categories = useReferenceList(() => getCategories(sport.value!))
const types = useReferenceList(() => getStatisticsCompetitionTypes(sport.value!))

const sport = computed(() => {
  const value = Number(route.query.sport)
  return Number.isInteger(value) && value > 0 ? value : null
})

function yesNo(value?: boolean) {
  return value ? t('yes') : t('no')
}

function gender(value?: string | null) {
  return value === 'M' || value === 'W' || value === 'O' ? t(`info_page.gender_${value}`) : ''
}

function selectSport(id: number) {
  if (id !== sport.value) void router.push({ query: { sport: String(id) } })
}

function openType(id: number) {
  void router.push({ name: 'info-competition-type', params: { id } })
}

function loadSportData() {
  void categories.load()
  void types.load()
}

watch(
  sport,
  (value) => {
    if (value === null) {
      categories.clear()
      types.clear()
    } else loadSportData()
  },
  { immediate: true },
)
watch(locale, () => {
  void sports.load()
  if (sport.value !== null) loadSportData()
})
void sports.load()
</script>

<style scoped lang="scss">
.sport-selection {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1rem;
}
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
.clickable-row {
  cursor: pointer;
}
.clickable-row:hover {
  background: rgb(128 128 128 / 12%);
}
</style>
