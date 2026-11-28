<template>
  <span class="event-date">{{ start }}</span>
  <template v-if="end && end !== start">
    - <span class="event-date">{{ end }}</span></template
  >
</template>

<script setup lang="ts">
defineProps<{ start: string; end: string }>()
</script>

<style scoped>
.event-date {
  white-space: nowrap;
}
</style>
