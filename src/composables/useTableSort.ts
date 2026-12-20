import { computed, ref, shallowRef, type Ref } from 'vue'
import { compareSortValues, createSortCollator } from '@/utils/tables'

type SortValue = string | number | null | undefined

/** Sorts a copy of the rows; missing values remain last in either direction. */
export function useTableSort<T, K extends string>(
  rows: Readonly<Ref<readonly T[]>>,
  fields: Record<K, (row: T) => SortValue>,
  initialKey: NoInfer<K>,
  initialDescending = false,
  locale?: Readonly<Ref<string>>,
) {
  const key: Ref<K> = shallowRef(initialKey)
  const descending = ref(initialDescending)
  const sorted = computed(() => {
    const collator = createSortCollator(locale?.value)
    return [...rows.value].sort((a, b) =>
      compareSortValues(fields[key.value](a), fields[key.value](b), descending.value, collator),
    )
  })

  function toggle(field: K) {
    if (key.value === field) descending.value = !descending.value
    else {
      key.value = field
      descending.value = false
    }
  }

  return { key, descending, sorted, toggle }
}
