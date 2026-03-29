import { describe, it, expect, vi } from 'vitest'
import { mountWithDefaults } from '../support/mount'
import { createMockBack } from '../support/router'

const mockBack = createMockBack()

vi.mock('vue-router', () => ({
  useRouter: () => ({
    back: mockBack,
  }),
}))

import ErrorNotFound from '../../src/pages/ErrorNotFound.vue'

describe('ErrorNotFound.vue', () => {
  it('renders translated 404 content', () => {
    const wrapper = mountWithDefaults(ErrorNotFound)

    expect(wrapper.text()).toContain('404')
    expect(wrapper.text()).toContain('error_404')
    expect(wrapper.text()).toContain('back')
  })

  it('navigates back when the button is clicked', async () => {
    const wrapper = mountWithDefaults(ErrorNotFound)

    await wrapper.get('button').trigger('click')

    expect(mockBack).toHaveBeenCalledTimes(1)
  })
})
