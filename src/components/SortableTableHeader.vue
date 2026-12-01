<template>
  <th scope="col" :aria-sort="active ? (descending ? 'descending' : 'ascending') : undefined">
    <button type="button" class="sort-button" @click="$emit('sort')">
      {{ label }}
      <span aria-hidden="true">{{ active ? (descending ? '▼' : '▲') : '↕' }}</span>
    </button>
  </th>
</template>

<script setup lang="ts">
defineProps<{ label: string; active: boolean; descending: boolean }>()
defineEmits<{ sort: [] }>()
</script>

<style scoped>
.sort-button {
  color: inherit;
  font: inherit;
  font-weight: bold;
  text-align: left;
  background: transparent;
  border: 0;
  padding: 0.5rem;
  margin: -0.5rem;
  cursor: pointer;
  min-height: 2.75rem;
}
.sort-button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}
</style>
