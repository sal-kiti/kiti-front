import { describe, expect, it } from 'vitest'
import { matArrowDownward, matArrowUpward, matUnfoldMore } from '@quasar/extras/material-icons'
import { sortIcon } from '@/utils/sortIcons'

describe('sort icons', () => {
  it.each([
    ['ascending', matArrowUpward],
    ['descending', matArrowDownward],
    ['none', matUnfoldMore],
  ] as const)('shows the %s icon as an SVG path', (direction, icon) => {
    expect(sortIcon(direction)).toBe(icon)
  })
})
