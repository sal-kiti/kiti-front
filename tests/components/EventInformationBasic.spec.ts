import { describe, it, expect } from 'vitest'
import EventInformationBasic from '../../src/components/EventInformationBasic.vue'
import { fakeEvent, fakeEventSingleDay, fakeEventWithDetails } from '../fixtures/events'
import { mountWithDefaults } from '../support/mount'

function mountComponent(event = fakeEvent) {
  return mountWithDefaults(EventInformationBasic, {
    props: { event },
  })
}

describe('EventInformationBasic.vue', () => {
  it('renders the full date range and optional details when present', () => {
    const wrapper = mountComponent(fakeEventWithDetails)

    expect(wrapper.text()).toContain('Local championship event')
    expect(wrapper.text()).toContain('https://example.org/event')
    expect(wrapper.text()).toContain('https://example.org/invitation')
    expect(wrapper.text()).toContain('2024-01-01 - 2024-01-03')
    expect(wrapper.text()).toContain('Test Organization')
    expect(wrapper.text()).toContain('Junior, Senior')
  })

  it('renders a single date and hides optional sections when data is missing', () => {
    const wrapper = mountComponent(fakeEventSingleDay)

    expect(wrapper.text()).toContain('2024-01-01')
    expect(wrapper.text()).not.toContain('2024-01-01 - 2024-01-01')
    expect(wrapper.text()).not.toContain('description')
    expect(wrapper.text()).not.toContain('web_page')
    expect(wrapper.text()).not.toContain('invitation')
    expect(wrapper.text()).not.toContain('categories')
  })
})
