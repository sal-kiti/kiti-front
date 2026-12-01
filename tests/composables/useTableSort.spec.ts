import { ref } from 'vue'
import { describe, expect, it } from 'vitest'
import { useTableSort } from '@/composables/useTableSort'

describe('useTableSort', () => {
  it('sorts numerically, keeps missing values last, and does not mutate rows', () => {
    const rows = ref([
      { name: 'B', value: 10 },
      { name: 'A', value: null },
      { name: 'C', value: 2 },
      { name: 'D', value: NaN },
    ])
    const sort = useTableSort(rows, { value: (row) => row.value, name: (row) => row.name }, 'value')
    expect(sort.sorted.value.map((row) => row.name)).toEqual(['C', 'B', 'A', 'D'])
    sort.toggle('value')
    expect(sort.sorted.value.map((row) => row.name)).toEqual(['B', 'C', 'A', 'D'])
    sort.toggle('name')
    expect(sort.sorted.value.map((row) => row.name)).toEqual(['A', 'B', 'C', 'D'])
    expect(rows.value.map((row) => row.name)).toEqual(['B', 'A', 'C', 'D'])
  })

  it('uses the selected locale for text sorting', () => {
    const rows = ref([{ name: 'Ääni' }, { name: 'Zebra' }])
    const locale = ref('en')
    const sort = useTableSort(rows, { name: (row) => row.name }, 'name', false, locale)
    expect(sort.sorted.value[0]!.name).toBe('Ääni')
    locale.value = 'fi'
    expect(sort.sorted.value[0]!.name).toBe('Zebra')
  })
})
