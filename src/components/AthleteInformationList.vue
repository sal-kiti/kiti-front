<template>
  <div v-if="items.length">
    <dt>{{ labels.title }}</dt>
    <dd v-for="info in current" :key="info.id">{{ describe(info) }}</dd>
    <dd v-if="current.length === 0" class="text-italic">{{ labels.noneCurrent }}</dd>
    <dd v-if="other.length">
      <q-btn
        flat
        dense
        no-caps
        class="toggle-button"
        :aria-expanded="expanded ? 'true' : 'false'"
        :label="expanded ? labels.showCurrent : labels.showAll"
        @click="expanded = !expanded"
      />
    </dd>
    <template v-if="expanded">
      <dd v-for="info in other" :key="info.id">{{ describe(info) }}</dd>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AthleteInformation } from '@/services/kiti/athletes'
import { informationValidity, isCurrentInformation, localIsoDate } from '@/utils/athletes'

const props = defineProps<{
  type: 'licence' | 'merit'
  items: readonly AthleteInformation[]
  /** Staff also see start dates; others see only end dates. */
  showStart: boolean
}>()

const { t } = useI18n()
const expanded = ref(false)
const today = localIsoDate()
const current = computed(() => props.items.filter((info) => isCurrentInformation(info, today)))
const other = computed(() => props.items.filter((info) => !isCurrentInformation(info, today)))
const labels = computed(() => {
  const count = props.items.length
  return props.type === 'licence'
    ? {
        title: t('athlete_page.licences'),
        noneCurrent: t('athlete_page.no_current_licences'),
        showAll: t('athlete_page.show_all_licences', { count }),
        showCurrent: t('athlete_page.show_current_licences'),
      }
    : {
        title: t('athlete_page.merits'),
        noneCurrent: t('athlete_page.no_current_merits'),
        showAll: t('athlete_page.show_all_merits', { count }),
        showCurrent: t('athlete_page.show_current_merits'),
      }
})

function describe(info: AthleteInformation) {
  const validity = informationValidity(info, props.showStart)
  if (!validity) return info.value
  const dates =
    validity.key === 'athlete_page.valid_between'
      ? t(validity.key, { start: validity.start, end: validity.end })
      : t(validity.key, { date: validity.date })
  return `${info.value} (${dates})`
}
</script>

<style scoped>
dt {
  font-weight: bold;
}

dd {
  margin: 0;
}

.toggle-button :deep(.q-btn__content) {
  text-decoration: underline;
}
</style>
