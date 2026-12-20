function isMissing(value: unknown) {
  return value == null || value === '' || (typeof value === 'number' && !Number.isFinite(value))
}

/**
 * Compares two cell values for sorting: numbers numerically, anything else with the collator.
 * Missing values (null, undefined, empty strings and non-finite numbers) stay last in either
 * direction.
 */
export function compareSortValues(
  left: unknown,
  right: unknown,
  descending: boolean,
  collator: Intl.Collator,
) {
  const leftMissing = isMissing(left)
  const rightMissing = isMissing(right)
  if (leftMissing || rightMissing) return Number(leftMissing) - Number(rightMissing)
  const comparison =
    typeof left === 'number' && typeof right === 'number'
      ? left - right
      : collator.compare(String(left), String(right))
  return descending ? -comparison : comparison
}

export function createSortCollator(locale?: string) {
  return new Intl.Collator(locale, { numeric: true, sensitivity: 'base' })
}

/**
 * QTable `table-row-class-fn` for rows whose main link has the `row-link` class, so that a click
 * anywhere in the row follows that link (see `tr.clickable-row` in app.scss).
 */
export function clickableRowClass() {
  return 'clickable-row'
}
