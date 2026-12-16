import { describe, it, expect, vi } from 'vitest'
import { mountWithDefaults } from '../support/mount'
import { createNamedStub } from '../support/quasar-stubs'

vi.mock('../../src/components/EventList.vue', () => ({
  default: createNamedStub('EventList', 'event-list'),
}))

vi.mock('../../src/components/EventDetail.vue', () => ({
  default: createNamedStub('EventDetail', 'event-detail'),
}))

import EventListPage from '../../src/pages/EventList.vue'
import EventDetailPage from '../../src/pages/EventDetail.vue'

describe('event page wrappers', () => {
  it('renders EventList inside q-page with a page heading', () => {
    const wrapper = mountWithDefaults(EventListPage)

    expect(wrapper.findComponent({ name: 'QPage' }).exists()).toBe(true)
    expect(wrapper.find('h1').text()).toBe('Events')
    expect(wrapper.find('[data-testid="event-list"]').exists()).toBe(true)
  })

  it('renders EventDetail inside q-page', () => {
    const wrapper = mountWithDefaults(EventDetailPage)

    expect(wrapper.findComponent({ name: 'QPage' }).exists()).toBe(true)
    expect(wrapper.find('[data-testid="event-detail"]').exists()).toBe(true)
  })
})
