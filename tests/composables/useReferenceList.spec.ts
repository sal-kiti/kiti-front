import { describe, expect, it } from 'vitest'
import { useReferenceList } from '@/composables/useReferenceList'

describe('useReferenceList', () => {
  it('loads items and reports errors', async () => {
    let fail = false
    const list = useReferenceList(() =>
      fail ? Promise.reject(new Error('x')) : Promise.resolve([1]),
    )
    await list.load()
    expect(list.items.value).toEqual([1])
    fail = true
    await list.load()
    expect(list.items.value).toEqual([])
    expect(list.error.value).toBe(true)
    expect(list.loading.value).toBe(false)
  })

  it('ignores stale responses and clears pending work', async () => {
    const resolvers: ((value: number[]) => void)[] = []
    const list = useReferenceList(() => new Promise<number[]>((done) => resolvers.push(done)))
    const first = list.load()
    const second = list.load()
    resolvers[1]!([2])
    await second
    resolvers[0]!([1])
    await first
    expect(list.items.value).toEqual([2])

    const pending = list.load()
    list.clear()
    resolvers[2]!([3])
    await pending
    expect(list.items.value).toEqual([])
    expect(list.loading.value).toBe(false)
  })
})
