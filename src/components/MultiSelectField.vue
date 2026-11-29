<template>
  <div>
    <label :for="id">{{ label }}</label>
    <select
      :id="id"
      v-model="selected"
      class="multi-select"
      multiple
      size="8"
      :disabled="disabled"
      :aria-describedby="`${id}-help`"
    >
      <option v-for="option in options" :key="option.id" :value="String(option.id)">
        {{ option.name }}
      </option>
    </select>
    <div :id="`${id}-help`">{{ $t('stats.choose_multiple') }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  id: string
  label: string
  options: { id: number; name: string }[]
  modelValue: string[]
  disabled?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string[]] }>()

const selected = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})
</script>

<style scoped>
.multi-select {
  display: block;
  width: 100%;
  min-height: 5rem;
  font: inherit;
}
</style>
