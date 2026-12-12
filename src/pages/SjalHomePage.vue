<script setup lang="ts">
import EventList from '@/components/EventList.vue'
import SjalRankingTable from '@/components/SjalRankingTable.vue'
import type { RollingRankingDivision } from '@/services/kiti/statistics'

const groups: ReadonlyArray<{ name: string; divisions: readonly RollingRankingDivision[] }> = [
  { name: 'recurve', divisions: ['y', 'n'] },
  { name: 'compound', divisions: ['yt', 'nt'] },
  { name: 'barebow', divisions: ['yv', 'nv'] },
  { name: 'longbow', divisions: ['ylb', 'nlb'] },
  { name: 'traditional', divisions: ['ytr', 'ntr'] },
]
</script>

<template>
  <q-page padding>
    <h1>{{ $t('home.heading') }}</h1>
    <p>{{ $t('home.description') }}</p>
    <section>
      <h2 class="heading-background bg-secondary">{{ $t('event.title', 2) }}</h2>
      <EventList :limit="8" />
    </section>
    <h2 class="heading-background bg-secondary">{{ $t('sjal.ranking') }}</h2>
    <div class="row q-col-gutter-md">
      <section v-for="group in groups" :key="group.name" class="col-12 col-md-6 col-lg-4">
        <h3>{{ $t(`sjal.${group.name}`) }}</h3>
        <div v-for="division in group.divisions" :key="division">
          <h4>{{ division.toUpperCase() }}</h4>
          <SjalRankingTable :query="{ mode: 'rolling', division, limit: 5 }" compact />
          <router-link :to="{ name: 'statistics-ranking', query: { division, rolling: 'true' } }">
            {{ $t('sjal.full', { division: division.toUpperCase() }) }}
          </router-link>
        </div>
      </section>
    </div>
  </q-page>
</template>
