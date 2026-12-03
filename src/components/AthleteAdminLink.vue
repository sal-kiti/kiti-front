<template>
  <q-btn
    v-if="app.userStatus === 'ready' && app.user.is_staff && app.editMode"
    outline
    no-caps
    :href="adminUrl"
    :label="$t('athlete_page.admin')"
    :aria-label="$t('athlete_page.admin_for', { name })"
    @click.stop
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useAppStore } from '@/stores/app'
import { normalizeBase } from '@/utils/url'

const props = defineProps<{ athleteId: number; name: string }>()
const app = useAppStore()
const adminUrl = computed(() => {
  let base = normalizeBase(import.meta.env.VITE_APP_ADMIN_URL || '/admin')
  while (base.endsWith('/')) base = base.slice(0, -1)
  return `${base}/results/athlete/${props.athleteId}/change/`
})
</script>
