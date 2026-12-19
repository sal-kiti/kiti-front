<template>
  <q-page padding>
    <h1>{{ $t('home.heading') }}</h1>
    <p>{{ $t('home.description') }}</p>

    <section v-for="section in sections" :key="section.title">
      <h2 class="heading-background bg-secondary">{{ $t(section.title, section.count) }}</h2>
      <p>{{ $t(section.description) }}</p>
      <q-btn
        v-if="section.to"
        color="primary"
        no-caps
        :label="$t(section.linkLabel!)"
        :to="section.to"
      />
      <p v-else>{{ $t('home.not_available') }}</p>
    </section>
  </q-page>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useAppStore } from '@/stores/app'
import { getActiveOrganizationProfile } from '@/organization/active'
import { isSectionEnabled } from '@/organization/profile'

const app = useAppStore()
const recordsSection = {
  title: 'record',
  count: 2,
  description: 'home.records_description',
  to: '/records',
  linkLabel: 'home.to_records',
}
const publicSections = [
  {
    title: 'event.title',
    count: 2,
    description: 'home.events_description',
    to: '/events',
    linkLabel: 'home.to_events',
  },
  {
    title: 'competition.title',
    count: 2,
    description: 'home.competitions_description',
    to: '/competitions',
    linkLabel: 'home.to_competitions',
  },
  {
    title: 'statistics',
    count: 1,
    description: 'home.statistics_description',
    to: '/statistics',
    linkLabel: 'home.to_statistics',
  },
  ...(isSectionEnabled(getActiveOrganizationProfile(), 'records') ? [recordsSection] : []),
  {
    title: 'athlete',
    count: 2,
    description: 'home.athletes_description',
    to: '/athletes',
    linkLabel: 'home.to_athletes',
  },
]
const infoSection = {
  title: 'info',
  count: 1,
  description: 'home.info_description',
  to: '/info',
  linkLabel: 'home.to_info',
}

const sections = computed(() => [
  ...publicSections,
  ...(app.userStatus === 'ready' && app.user.is_authenticated ? [infoSection] : []),
])
</script>
