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
              <th scope="col" :aria-sort="sortOrder(internalSort, 'abbreviation')">
                <button
                  type="button"
                  class="sort-button"
                  @click="toggleInternalSort('abbreviation')"
                >
                  {{ $t('info_page.abbreviation') }}
                </button>
              </th>
              <th scope="col" :aria-sort="sortOrder(internalSort, 'name')">
                <button type="button" class="sort-button" @click="toggleInternalSort('name')">
                  {{ $t('name') }}
                </button>
              </th>
              <th scope="col" :aria-sort="sortOrder(internalSort, 'areas')">
                <button type="button" class="sort-button" @click="toggleInternalSort('areas')">
                  {{ $t('info_page.area') }}
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in sortedClubs" :key="item.id">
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
              <th scope="col" :aria-sort="sortOrder(externalSort, 'abbreviation')">
                <button
                  type="button"
                  class="sort-button"
                  @click="toggleExternalSort('abbreviation')"
                >
                  {{ $t('info_page.abbreviation') }}
                </button>
              </th>
              <th scope="col" :aria-sort="sortOrder(externalSort, 'name')">
                <button type="button" class="sort-button" @click="toggleExternalSort('name')">
                  {{ $t('name') }}
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in sortedExternal" :key="item.id">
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
type InternalSortKey = 'abbreviation' | 'name' | 'areas'
type ExternalSortKey = 'abbreviation' | 'name'
type SortState<Key extends string> = { key: Key; descending: boolean } | null
const organizations = ref<Organization[]>([])
const areas = ref<Area[]>([])
const loading = ref(false)
const error = ref(false)
const internalSort = ref<SortState<InternalSortKey>>(null)
const externalSort = ref<SortState<ExternalSortKey>>(null)
let generation = 0

const clubs = computed(() => organizations.value.filter((item) => !item.external))
const external = computed(() => organizations.value.filter((item) => item.external))
const sortedClubs = computed(() =>
  sortOrganizations(clubs.value, internalSort.value, (item, key) =>
    key === 'areas' ? areaNames(item.areas) : item[key],
  ),
)
const sortedExternal = computed(() =>
  sortOrganizations(external.value, externalSort.value, (item, key) => item[key]),
)

function areaNames(ids?: number[]) {
  return (ids ?? [])
    .map((id) => areas.value.find((area) => area.id === id)?.name)
    .filter(Boolean)
    .join(', ')
}

function sortOrganizations<Key extends string>(
  items: Organization[],
  sort: SortState<Key>,
  value: (item: Organization, key: Key) => string,
) {
  if (!sort) return items
  const collator = new Intl.Collator(locale.value, { numeric: true, sensitivity: 'base' })
  const direction = sort.descending ? -1 : 1
  return [...items].sort(
    (left, right) => direction * collator.compare(value(left, sort.key), value(right, sort.key)),
  )
}

function nextSort<Key extends string>(current: SortState<Key>, key: Key): SortState<Key> {
  return {
    key,
    descending: current?.key === key ? !current.descending : false,
  }
}

function toggleInternalSort(key: InternalSortKey) {
  internalSort.value = nextSort(internalSort.value, key)
}

function toggleExternalSort(key: ExternalSortKey) {
  externalSort.value = nextSort(externalSort.value, key)
}

function sortOrder<Key extends string>(sort: SortState<Key>, key: Key) {
  if (sort?.key !== key) return 'none'
  return sort.descending ? 'descending' : 'ascending'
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
.sort-button {
  border: 0;
  padding: 0;
  color: inherit;
  background: transparent;
  font: inherit;
  font-weight: inherit;
  text-align: left;
  cursor: pointer;
}
.sort-button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}
</style>
