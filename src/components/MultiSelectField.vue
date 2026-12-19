<template>
  <div>
    <label :for="id">{{ label }}</label>
    <select
      :id="id"
      ref="select"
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
import { computed, nextTick, useTemplateRef, watch } from 'vue'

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
const select = useTemplateRef<HTMLSelectElement>('select')

/**
 * Values set from outside, such as a link, can be below the visible rows; scrolls the first one
 * into view unless the user is choosing in the list.
 */
async function revealSelection() {
  await nextTick()
  const element = select.value
  const first = element?.selectedOptions[0]
  if (!element || !first || document.activeElement === element) return
  const list = element.getBoundingClientRect()
  const option = first.getBoundingClientRect()
  if (option.top < list.top || option.bottom > list.bottom) {
    element.scrollTop += option.top - list.top
  }
}

watch([() => props.options, () => props.modelValue], revealSelection, { immediate: true })
</script>

<style scoped>
.multi-select {
  display: block;
  width: 100%;
  min-height: 5rem;
  font: inherit;
}
/* Browsers grey out the selection of an unfocused list, which is lost in dark mode. The gradient
   keeps Chrome from replacing the background of selected options. */
.multi-select option:checked {
  color: #fff;
  background: #1565c0 linear-gradient(#1565c0, #1565c0);
}
:global(body.body--dark .multi-select option:checked) {
  color: #000;
  background: #90caf9 linear-gradient(#90caf9, #90caf9);
}
/* In a focused list, browsers force the system selection text colour. In dark mode it can be
   light or dark depending on the browser and system theme, so only its paired system background
   is sure to contrast with it. In light mode it is white, which the blue above suits. */
:global(body.body--dark .multi-select:focus option:checked) {
  color: SelectedItemText;
  background: SelectedItem;
}
</style>
