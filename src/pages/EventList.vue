<template>
  <q-page padding>
    <h1>{{ $t('event.title', 2) }}</h1>
    <EventList />
  </q-page>
</template>

<script setup lang="ts">
import EventList from '@/components/EventList.vue'
</script>
