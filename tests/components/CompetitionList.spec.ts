import { describe, it, expect } from 'vitest'

import CompetitionList from '../../src/components/CompetitionList.vue'
import { fakeCompetitions, manyCompetitions } from '../fixtures/events'
import { buildCompetition } from '../fixtures/builders'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'

function mountComponent(competitions = fakeCompetitions) {
  return mountWithDefaults(CompetitionList, {
    props: { competitions },
  })
}

describe('CompetitionList.vue', () => {
  it('updates translated column labels when the language changes', async () => {
    mockLocale.value = 'en'
    const wrapper = mountComponent()
    const table = wrapper.findComponent({ name: 'QTable' })

    expect(table.props('columns').map((column: { label: string }) => column.label)).toEqual([
      'date',
      'competition.type',
      'competition.level',
    ])

    mockLocale.value = 'fi'
    await wrapper.vm.$nextTick()

    expect(table.props('columns').map((column: { label: string }) => column.label)).toEqual([
      'Päivämäärä',
      'Laji',
      'Luokitus',
    ])
    mockLocale.value = 'en'
  })

  it('passes competitions and column labels to the table', () => {
    const wrapper = mountComponent([
      buildCompetition(),
      buildCompetition({
        id: 2,
        type: '50m competition',
        level: 'advanced',
        date_start: '2024-02-10',
        date_end: '2024-02-10',
      }),
    ])

    expect(wrapper.text()).toContain('date')
    expect(wrapper.text()).toContain('competition.type')
    expect(wrapper.text()).toContain('competition.level')
    expect(wrapper.text()).toContain('10m competition')
    expect(wrapper.text()).toContain('50m competition')
  })

  it('hides the table footer when there are 50 competitions or fewer', () => {
    const wrapper = mountComponent(fakeCompetitions)

    expect(wrapper.find('.q-table__bottom').exists()).toBe(false)
  })

  it('shows the table footer when there are more than 50 competitions', () => {
    const wrapper = mountComponent(manyCompetitions)

    expect(wrapper.find('.q-table__bottom').exists()).toBe(true)
  })

  it('renders date ranges only when the end date differs from the start date', () => {
    const wrapper = mountComponent()
    const text = wrapper.text()

    expect(text).toContain('2024-01-01')
    expect(text).toContain('- 2024-01-02')
    expect(text).toContain('2024-01-03')
    expect(text).not.toContain('2024-01-03 - 2024-01-03')
  })
})
