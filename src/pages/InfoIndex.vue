<template>
  <q-page padding>
    <h1>{{ $t('info') }}</h1>
    <section v-for="item in sections" :key="item.to">
      <h2 class="heading-background bg-secondary">{{ $t(item.title) }}</h2>
      <p>{{ $t(item.description) }}</p>
      <q-btn color="primary" no-caps :label="$t(item.link)" :to="item.to" />
    </section>
  </q-page>
</template>

<script setup lang="ts">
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
  },
]
</script>
