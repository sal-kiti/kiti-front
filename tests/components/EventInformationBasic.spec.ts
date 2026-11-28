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
    expect(wrapper.find('a[href="https://example.org/event"]').text()).toBe(
      'https://example.org/event',
    )
    expect(wrapper.find('a[href="https://example.org/invitation"]').text()).toBe(
      'https://example.org/invitation',
    )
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

  it('renders invalid or unsafe URLs as text rather than links', () => {
    const wrapper = mountComponent({
      ...fakeEvent,
      web_page: 'javascript:alert(1)',
      invitation: '/relative',
    })
    expect(wrapper.findAll('a')).toHaveLength(0)
    expect(wrapper.text()).toContain('javascript:alert(1)')
    expect(wrapper.text()).toContain('/relative')
  })

  it('accepts valid HTTP links but not malformed absolute URLs', () => {
    const wrapper = mountComponent({
      ...fakeEvent,
      web_page: 'http://example.org/event',
      invitation: 'https:invalid',
    })
    expect(wrapper.find('a[href="http://example.org/event"]').exists()).toBe(true)
    expect(wrapper.findAll('a')).toHaveLength(1)
  })
})
