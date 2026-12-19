import { nextTick, ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { useSingleSport } from '@/composables/useSingleSport'

const rifle = { id: 1, name: 'Rifle' }
const pistol = { id: 2, name: 'Pistol' }

describe('useSingleSport', () => {
  it('selects the only sport whenever nothing is selected', async () => {
    const sports = ref<(typeof rifle)[]>([])
    const selected = ref<number | null>(null)
    const select = vi.fn((sport: typeof rifle) => (selected.value = sport.id))
    const single = useSingleSport(sports, () => selected.value === null, select)

    expect(single.value).toBeNull()
    sports.value = [rifle]
    await nextTick()
    expect(single.value).toEqual(rifle)
    expect(select).toHaveBeenCalledExactlyOnceWith(rifle)

    selected.value = null
    await nextTick()
    expect(select).toHaveBeenCalledTimes(2)
    expect(selected.value).toBe(1)
  })

  it('leaves the choice to the user when there are several sports or one is selected', async () => {
    const sports = ref([rifle, pistol])
    const selected = ref<number | null>(null)
    const select = vi.fn()
    const single = useSingleSport(sports, () => selected.value === null, select)

    expect(single.value).toBeNull()
    selected.value = 7
    sports.value = [rifle]
    await nextTick()
    expect(single.value).toEqual(rifle)
    expect(select).not.toHaveBeenCalled()
  })
})
