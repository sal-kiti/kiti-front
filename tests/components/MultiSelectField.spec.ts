import { describe, expect, it } from 'vitest'
import { mountWithDefaults } from '../support/mount'
import MultiSelectField from '@/components/MultiSelectField.vue'

describe('MultiSelectField', () => {
  it('keeps earlier selections and emits all selected values', async () => {
    const wrapper = mountWithDefaults(MultiSelectField, {
      props: {
        id: 'x',
        label: 'Label',
        options: [
          { id: 1, name: 'A' },
          { id: 2, name: 'B' },
        ],
        modelValue: ['1'],
      },
    })
    const options = wrapper.findAll('option')
    expect((options[0]!.element as HTMLOptionElement).selected).toBe(true)
    expect((options[1]!.element as HTMLOptionElement).selected).toBe(false)
    ;(options[1]!.element as HTMLOptionElement).selected = true
    await wrapper.find('select').trigger('change')
    expect(wrapper.emitted('update:modelValue')![0]).toEqual([['1', '2']])
  })
})
