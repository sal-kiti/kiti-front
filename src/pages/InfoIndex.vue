<template>
  <q-page padding>
    <h1>{{ $t('info') }}</h1>
    <section v-for="item in visibleSections" :key="item.to">
      <h2 class="heading-background bg-secondary">{{ $t(item.title) }}</h2>
      <p>{{ $t(item.description) }}</p>
      <q-btn color="primary" no-caps :label="$t(item.link)" :to="item.to" />
    </section>
  </q-page>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useAppStore } from '@/stores/app'

const app = useAppStore()
const sections = [
  {
    title: 'info_page.sport',
    description: 'info_page.sport_description',
    link: 'info_page.to_sport',
    to: '/info/sports',
  },
  {
    title: 'info_page.organization',
    description: 'info_page.organization_description',
    link: 'info_page.to_organization',
    to: '/info/organizations',
  },
  {
    title: 'info_page.judges',
    description: 'info_page.judges_description',
    link: 'info_page.to_judges',
    to: '/info/judges',
    authenticated: true,
  },
  {
    title: 'tools.athlete_check',
    description: 'tools.athlete_check_description',
    link: 'tools.to_athlete_check',
    to: '/info/athlete-check',
    authenticated: true,
  },
  {
    title: 'athlete_import.title',
    description: 'athlete_import.description',
    link: 'athlete_import.to_import',
    to: '/info/athlete-import',
    staff: true,
  },
  {
    title: 'pelias.title',
    description: 'pelias.description',
    link: 'pelias.title',
    to: '/pelias/import',
    authenticated: true,
  },
]
const visibleSections = computed(() =>
  sections.filter(
    (item) => (!item.authenticated || app.isAuthenticated) && (!item.staff || app.isStaff),
  ),
)
</script>
