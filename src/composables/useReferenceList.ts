import { ref, type Ref } from 'vue'

/** Loads a reference list; only the most recent request may update the state. */
export function useReferenceList<T>(fetch: () => Promise<T[]>) {
  const items = ref([]) as Ref<T[]>
  const loading = ref(false)
  const error = ref(false)
  let generation = 0

  async function load() {
    const request = ++generation
    loading.value = true
    error.value = false
    try {
      const result = await fetch()
      if (request === generation) items.value = result
    } catch {
      if (request === generation) {
        items.value = []
        error.value = true
      }
    } finally {
      if (request === generation) loading.value = false
    }
  }

  /** Discards the current items and invalidates any pending request. */
  function clear() {
    generation++
    items.value = []
    loading.value = false
    error.value = false
  }

  return { items, loading, error, load, clear }
}
