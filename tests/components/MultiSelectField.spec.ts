import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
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

  describe('revealing a selection set from outside', () => {
    afterEach(() => vi.restoreAllMocks())
    const options = Array.from({ length: 20 }, (_, index) => ({ id: index + 1, name: `${index}` }))
    // The list shows rows 0–100 px; each option is 10 px high and starts at its index × 10 px.
    function mockLayout() {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
      ) {
        const offset =
          this instanceof HTMLOptionElement
            ? this.index * 10 - (this.parentElement as HTMLSelectElement).scrollTop
            : 0
        const height = this instanceof HTMLOptionElement ? 10 : 100
        return DOMRect.fromRect({ x: 0, y: offset, width: 100, height })
      })
    }
    const mountField = (modelValue: string[], attachTo?: HTMLElement) =>
      mountWithDefaults(MultiSelectField, {
        props: { id: 'x', label: 'Label', options: [], modelValue },
        ...(attachTo ? { attachTo } : {}),
      })

    it('scrolls the first selected option into view when the options arrive', async () => {
      mockLayout()
      const wrapper = mountField(['15', '18'])
      const select = wrapper.find('select').element
      await flushPromises()
      expect(select.scrollTop).toBe(0)

      await wrapper.setProps({ options })
      await flushPromises()
      expect(select.scrollTop).toBe(140)

      await wrapper.setProps({ modelValue: ['3'] })
      await flushPromises()
      expect(select.scrollTop).toBe(20)

      await wrapper.setProps({ modelValue: ['5'] })
      await flushPromises()
      expect(select.scrollTop).toBe(20)
    })

    it('leaves the list alone while the user is choosing in it', async () => {
      mockLayout()
      const wrapper = mountField([], document.body)
      await wrapper.setProps({ options })
      const select = wrapper.find('select').element
      select.focus()
      await wrapper.setProps({ modelValue: ['15'] })
      await flushPromises()
      expect(select.scrollTop).toBe(0)
      wrapper.unmount()
    })
  })
})
