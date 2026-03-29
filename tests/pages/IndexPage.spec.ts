import { describe, it, expect } from 'vitest'
import { mountWithDefaults } from '../support/mount'

import IndexPage from '../../src/pages/IndexPage.vue'

describe('IndexPage.vue', () => {
  it('renders the app title inside q-page', () => {
    const wrapper = mountWithDefaults(IndexPage)

    expect(wrapper.findComponent({ name: 'QPage' }).exists()).toBe(true)
    expect(wrapper.text()).toContain('Kiti')
  })
})
