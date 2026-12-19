import { computed, watch, type Ref } from 'vue'

/**
 * The only available sport, or null when there are none or several. While nothing is selected,
 * the only sport is selected through `select`, so that pages can hide their sport choice.
 */
export function useSingleSport<Sport extends { id: number }>(
  sports: Readonly<Ref<readonly Sport[]>>,
  isUnselected: () => boolean,
  select: (sport: Sport) => void,
) {
  const singleSport = computed(() => (sports.value.length === 1 ? sports.value[0]! : null))
  watch(
    [singleSport, isUnselected],
    ([sport, unselected]) => {
      if (sport && unselected) select(sport)
    },
    { immediate: true },
  )
  return singleSport
}
