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
