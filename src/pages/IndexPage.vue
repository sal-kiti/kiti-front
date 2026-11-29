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

    <section v-if="app.userStatus === 'ready' && app.user.is_authenticated">
      <h2 class="heading-background bg-secondary">{{ $t('info') }}</h2>
      <p>{{ $t('home.info_description') }}</p>
      <p>{{ $t('home.not_available') }}</p>
    </section>
  </q-page>
</template>

<script setup lang="ts">
import { useAppStore } from '@/stores/app'

const app = useAppStore()
const sections = [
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
  {
    title: 'record',
    count: 2,
    description: 'home.records_description',
    to: '/records',
    linkLabel: 'home.to_records',
  },
  {
    title: 'athlete',
    count: 2,
    description: 'home.athletes_description',
    to: '/athletes',
    linkLabel: 'home.to_athletes',
  },
]
</script>
