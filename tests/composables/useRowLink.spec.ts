import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useRowLink } from '@/composables/useRowLink'

const RowTable = defineComponent({
  setup() {
    const { openRowLink } = useRowLink()
    const to = { name: 'target', params: { id: 7 } }
    return () =>
      h('table', [
        h('tbody', [
          h('tr', { class: 'clickable-row', onClick: (event: Event) => openRowLink(event, to) }, [
            h('td', { class: 'plain' }, 'Text'),
            h('td', [h('button', { type: 'button' }, 'Act')]),
            h('td', [h('a', { href: '#elsewhere' }, 'Elsewhere')]),
          ]),
        ]),
      ])
  },
})

async function mountTable() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { render: () => null } },
      { path: '/target/:id', name: 'target', component: { render: () => null } },
    ],
  })
  await router.push('/')
  const wrapper = mount(RowTable, { global: { plugins: [router] }, attachTo: document.body })
  return { wrapper, router }
}

describe('useRowLink', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('opens the link when the row is clicked outside its controls', async () => {
    const { wrapper, router } = await mountTable()
    await wrapper.find('.plain').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/target/7'))
  })

  it('leaves clicks on buttons and links to the element itself', async () => {
    const { wrapper, router } = await mountTable()
    const push = vi.spyOn(router, 'push')
    await wrapper.find('button').trigger('click')
    await wrapper.find('a').trigger('click')
    expect(push).not.toHaveBeenCalled()
  })

  it('does not navigate when the click ends a text selection', async () => {
    const { wrapper, router } = await mountTable()
    const push = vi.spyOn(router, 'push')
    vi.spyOn(window, 'getSelection').mockReturnValue({ type: 'Range' } as Selection)
    await wrapper.find('.plain').trigger('click')
    expect(push).not.toHaveBeenCalled()
  })

  it('opens the link in a new tab with a modifier key', async () => {
    const { wrapper, router } = await mountTable()
    const push = vi.spyOn(router, 'push')
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    await wrapper.find('.plain').trigger('click', { ctrlKey: true })
    expect(open).toHaveBeenCalledWith('/target/7', '_blank', 'noopener')
    expect(push).not.toHaveBeenCalled()
  })
})
