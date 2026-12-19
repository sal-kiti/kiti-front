<template>
  <q-page padding :aria-busy="links.loading.value">
    <h1>{{ $t('stats.saved_links') }}</h1>
    <router-link class="internal-link" :to="{ name: 'statistics' }">{{
      $t('statistics')
    }}</router-link>
    <p v-if="updatedName" aria-live="polite" aria-atomic="true">
      {{ $t('stats.settings_saved', { name: updatedName }) }}
    </p>
    <p v-if="links.loading.value" aria-live="polite" aria-atomic="true">
      {{ $t('stats.links_loading') }}
    </p>
    <q-banner v-else-if="links.error.value" class="text-negative q-my-md" role="alert">
      {{ $t('error_loading') }}
      <template #action><q-btn flat :label="$t('retry')" @click="links.load" /></template>
    </q-banner>
    <template v-else>
      <p v-if="links.items.value.length === 0" aria-live="polite" aria-atomic="true">
        {{ $t('stats.links_empty') }}
      </p>
      <div class="groups">
        <section v-for="[group, items] in groups" :key="group">
          <h2>{{ group }}</h2>
          <ul>
            <li v-for="item in items" :key="item.id">
              <router-link
                class="internal-link"
                :to="{ name: 'statistics-links', params: { id: item.id } }"
              >
                {{ item.name }}
              </router-link>
              <span v-if="canEdit" class="link-visibility">
                {{ $t('competition.visibility') }}:
                {{ $t(item.public ? 'competition.public' : 'competition.hidden') }}
              </span>
              <q-btn
                v-if="canEdit && item.permissions.update"
                :id="`statistics-link-edit-${item.id}`"
                flat
                :label="$t('stats.edit_settings')"
                :aria-label="`${$t('stats.edit_settings')}: ${item.name}`"
                :disable="saving || deleting"
                @click="edit(item)"
              />
              <q-btn
                v-if="canUseAsBase && bases.get(item.id)"
                flat
                :label="$t('stats.use_as_base')"
                :aria-label="`${$t('stats.use_as_base')}: ${item.name}`"
                :disable="saving || deleting"
                @click="useAsBase(item)"
              />
              <q-btn
                v-if="canEdit && item.permissions.write"
                flat
                color="negative"
                :label="$t('stats.delete')"
                :aria-label="`${$t('stats.delete')}: ${item.name}`"
                :disable="saving || deleting"
                @click="selectedForDeletion = item"
              />
              <form
                v-if="canEdit && item.permissions.update && editingId === item.id"
                class="link-settings q-my-sm"
                :aria-label="`${$t('stats.edit_settings')}: ${item.name}`"
                @submit.prevent="saveSettings(item)"
              >
                <q-input
                  v-model="draftName"
                  :for="`statistics-link-name-${item.id}`"
                  :label="$t('stats.link_name')"
                  maxlength="255"
                  required
                  outlined
                  :disable="saving"
                />
                <q-input
                  v-model="draftGroup"
                  :for="`statistics-link-group-${item.id}`"
                  :label="$t('stats.group_name')"
                  maxlength="255"
                  required
                  outlined
                  :disable="saving"
                />
                <q-input
                  v-model="draftDescription"
                  :for="`statistics-link-description-${item.id}`"
                  :label="$t('description')"
                  outlined
                  :disable="saving"
                />
                <q-input
                  v-model="draftHighlight"
                  :for="`statistics-link-highlight-${item.id}`"
                  type="number"
                  :label="$t('stats.highlight')"
                  min="-32768"
                  max="32767"
                  step="1"
                  outlined
                  :disable="saving"
                />
                <q-toggle
                  v-model="draftPublic"
                  :label="$t('stats.link_public')"
                  :disable="saving"
                />
                <q-input
                  v-model="draftOrder"
                  :for="`statistics-link-order-${item.id}`"
                  type="number"
                  :label="$t('stats.link_order')"
                  :hint="$t('stats.link_order_hint')"
                  min="-32768"
                  max="32767"
                  step="1"
                  required
                  outlined
                  :disable="saving"
                />
                <q-banner v-if="updateError" class="text-negative" role="alert">
                  {{ $t(updateError) }}
                </q-banner>
                <div class="settings-actions">
                  <q-btn
                    type="submit"
                    color="primary"
                    :label="$t('stats.save')"
                    :disable="saving"
                  />
                  <q-btn
                    type="button"
                    flat
                    :label="$t('stats.cancel')"
                    :disable="saving"
                    @click="editingId = null"
                  />
                </div>
                <span v-if="saving" aria-live="polite" aria-atomic="true">{{
                  $t('stats.saving')
                }}</span>
              </form>
            </li>
          </ul>
        </section>
      </div>
      <p v-if="route.params.id && !selected" role="alert">{{ $t('stats.link_missing') }}</p>
      <StatisticsResults
        v-if="selected && selectedQuery"
        :key="selected.id"
        :query="selectedQuery"
        :title="selected.name"
        :description="selected.description ?? ''"
        :highlight="selected.highlight ?? null"
      />
    </template>
    <q-banner v-if="deleteError" class="text-negative q-my-md" role="alert">{{
      $t(deleteError)
    }}</q-banner>
    <q-dialog
      :model-value="!!selectedAsBase"
      aria-labelledby="statistics-base-title"
      @update:model-value="!$event && (selectedAsBase = null)"
    >
      <q-card>
        <q-card-section id="statistics-base-title">{{
          $t('stats.base_omitted', {
            name: selectedAsBase?.name,
            terms: selectedAsBase ? bases.get(selectedAsBase.id)?.dropped.join(', ') : '',
          })
        }}</q-card-section>
        <q-card-actions align="right">
          <q-btn flat :label="$t('stats.cancel')" @click="selectedAsBase = null" />
          <q-btn
            flat
            :label="$t('stats.base_continue')"
            @click="selectedAsBase && openBase(selectedAsBase)"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
    <q-dialog
      :model-value="!!selectedForDeletion"
      :persistent="deleting"
      aria-labelledby="delete-statistics-title"
      @update:model-value="!$event && (selectedForDeletion = null)"
    >
      <q-card>
        <q-card-section id="delete-statistics-title">{{
          $t('stats.delete_confirm', { name: selectedForDeletion?.name })
        }}</q-card-section>
        <q-card-actions align="right">
          <q-btn
            flat
            :label="$t('stats.cancel')"
            :disable="deleting"
            @click="selectedForDeletion = null"
          />
          <q-btn
            flat
            color="negative"
            :label="$t('stats.delete')"
            :disable="deleting"
            @click="remove"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import axios from 'axios'
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import StatisticsResults from '@/components/StatisticsResults.vue'
import { useReferenceList } from '@/composables/useReferenceList'
import {
  deleteStatisticsLink,
  getStatisticsLinks,
  updateStatisticsLink,
  type StatisticsLink,
} from '@/services/kiti/statistics'
import { useAppStore } from '@/stores/app'
import { hasStatisticsFilter, type StatisticsFilter } from '@/features/registry'
import { getActiveOrganizationProfile } from '@/organization/active'
import { canCreateStatisticsLinks, savedLinkBase } from '@/utils/statistics'

const route = useRoute()
const router = useRouter()
const app = useAppStore()
const { locale } = useI18n()
const links = useReferenceList(getStatisticsLinks)
const selectedForDeletion = ref<StatisticsLink | null>(null)
const deleting = ref(false)
const deleteError = ref('')
const editingId = ref<number | null>(null)
const draftName = ref('')
const draftGroup = ref('')
const draftDescription = ref('')
const draftHighlight = ref('')
const draftPublic = ref(false)
const draftOrder = ref('')
const saving = ref(false)
const updateError = ref('')
const updatedName = ref('')
const canEdit = computed(() => app.userStatus === 'ready' && app.user.is_staff && app.editMode)
/** Saved search terms can start a new link for those who may save one. */
const canUseAsBase = computed(() => app.editMode && canCreateStatisticsLinks(app))
const isFilterEnabled = (filter: StatisticsFilter) =>
  hasStatisticsFilter(getActiveOrganizationProfile(), filter)
const bases = computed(
  () =>
    new Map(links.items.value.map((item) => [item.id, savedLinkBase(item.link, isFilterEnabled)])),
)
const selectedAsBase = ref<StatisticsLink | null>(null)
const selected = computed(() =>
  links.items.value.find((item) => String(item.id) === route.params.id),
)
const selectedQuery = computed(() => (selected.value ? { savedLink: selected.value.link } : null))
const groups = computed(() => {
  const grouped = new Map<string, StatisticsLink[]>()
  for (const item of links.items.value) {
    const group = grouped.get(item.group) ?? []
    group.push(item)
    grouped.set(item.group, group)
  }
  return grouped
})

function openBase(item: StatisticsLink) {
  const base = bases.value.get(item.id)
  selectedAsBase.value = null
  if (base) void router.push({ name: 'statistics', query: base.query })
}

/** Terms the search form cannot hold are left out of the new search, after confirmation. */
function useAsBase(item: StatisticsLink) {
  if (bases.value.get(item.id)?.dropped.length) selectedAsBase.value = item
  else openBase(item)
}

function edit(item: StatisticsLink) {
  editingId.value = item.id
  draftName.value = item.name
  draftGroup.value = item.group
  draftDescription.value = item.description ?? ''
  draftHighlight.value = item.highlight == null ? '' : String(item.highlight)
  draftPublic.value = item.public === true
  draftOrder.value = String(item.order ?? 0)
  updateError.value = ''
  updatedName.value = ''
}

async function saveSettings(item: StatisticsLink) {
  if (!canEdit.value || !item.permissions.update || saving.value || deleting.value) return
  if (
    !draftName.value.trim() ||
    !draftGroup.value.trim() ||
    draftName.value.length > 255 ||
    draftGroup.value.length > 255
  ) {
    updateError.value = 'stats.link_name_group_invalid'
    return
  }
  const highlight = draftHighlight.value === '' ? null : Number(draftHighlight.value)
  if (
    highlight !== null &&
    (!/^-?\d+$/.test(draftHighlight.value) || highlight < -32768 || highlight > 32767)
  ) {
    updateError.value = 'stats.highlight_invalid'
    return
  }
  const order = Number(draftOrder.value)
  if (!/^-?\d+$/.test(draftOrder.value) || order < -32768 || order > 32767) {
    updateError.value = 'stats.link_order_invalid'
    return
  }
  saving.value = true
  updateError.value = ''
  try {
    const updated = await updateStatisticsLink(item.id, {
      name: draftName.value,
      group: draftGroup.value,
      description: draftDescription.value,
      highlight,
      public: draftPublic.value,
      order,
    })
    updatedName.value = updated.name
    editingId.value = null
    await links.load()
    saving.value = false
    await nextTick()
    if (document.activeElement === document.body) {
      document.getElementById(`statistics-link-edit-${item.id}`)?.focus()
    }
  } catch (err) {
    updateError.value =
      axios.isAxiosError(err) && [401, 403].includes(err.response?.status ?? 0)
        ? 'stats.permission_denied'
        : 'stats.update_failed'
  } finally {
    saving.value = false
  }
}

async function remove() {
  if (!selectedForDeletion.value?.permissions.write || deleting.value || !canEdit.value) return
  const id = selectedForDeletion.value.id
  deleting.value = true
  deleteError.value = ''
  try {
    await deleteStatisticsLink(id)
  } catch (err) {
    deleteError.value =
      axios.isAxiosError(err) && [401, 403].includes(err.response?.status ?? 0)
        ? 'stats.permission_denied'
        : 'stats.delete_failed'
    deleting.value = false
    selectedForDeletion.value = null
    return
  }
  selectedForDeletion.value = null
  await links.load()
  if (route.params.id === String(id)) {
    try {
      await router.push({ name: 'statistics-links' })
    } catch (err) {
      console.error('Failed to return to saved statistics:', err)
      deleteError.value = 'stats.delete_navigation_failed'
    }
  }
  deleting.value = false
}

void links.load()
watch(locale, () => void links.load())
</script>

<style scoped>
.groups {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
  gap: 1rem;
}
.link-settings {
  max-width: 22rem;
}
.link-visibility {
  display: inline-block;
  margin-left: 0.5rem;
}
.link-settings :deep(.q-field) {
  margin-bottom: 0.75rem;
}
.settings-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.5rem;
}
</style>
