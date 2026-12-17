import { matArrowDownward, matArrowUpward, matUnfoldMore } from '@quasar/extras/material-icons'

export type SortDirection = 'ascending' | 'descending' | 'none'

/** The icon of a sortable column header for its `aria-sort` direction. */
export function sortIcon(direction: SortDirection): string {
  if (direction === 'ascending') return matArrowUpward
  if (direction === 'descending') return matArrowDownward
  return matUnfoldMore
}
