import { computed, ref, shallowRef, type Ref } from 'vue'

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
    const collator = new Intl.Collator(locale?.value, { numeric: true, sensitivity: 'base' })
    return [...rows.value].sort((a, b) => {
      const left = fields[key.value](a)
      const right = fields[key.value](b)
      const leftMissing =
        left == null || left === '' || (typeof left === 'number' && !Number.isFinite(left))
      const rightMissing =
        right == null || right === '' || (typeof right === 'number' && !Number.isFinite(right))
      if (leftMissing || rightMissing) return Number(leftMissing) - Number(rightMissing)
      const comparison =
        typeof left === 'number' && typeof right === 'number'
          ? left - right
          : collator.compare(String(left), String(right))
      return descending.value ? -comparison : comparison
    })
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
