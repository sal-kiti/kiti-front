import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import { mockLocale } from '../support/i18n'

const { getStatisticsLinks, deleteStatisticsLink, updateStatisticsLink, app } = vi.hoisted(() => ({
  getStatisticsLinks: vi.fn(),
  deleteStatisticsLink: vi.fn(),
  updateStatisticsLink: vi.fn(),
  app: {
    userStatus: 'ready',
    user: { is_authenticated: false, is_staff: false },
    editMode: false,
  },
}))
vi.mock('@/services/kiti/statistics', () => ({
  getStatisticsLinks,
  deleteStatisticsLink,
  updateStatisticsLink,
}))
vi.mock('@/stores/app', () => ({ useAppStore: () => app }))
vi.mock('@/components/StatisticsResults.vue', () => ({
  default: {
    props: ['query', 'title', 'description', 'highlight'],
    template:
      '<div class="results">{{ title }} {{ description }} {{ highlight }} {{ query.savedLink }}</div>',
  },
}))
import StatisticsLinks from '@/pages/StatisticsLinks.vue'

const links = [
  {
    id: 1,
    group: 'First',
    name: 'One',
    link: '?sport=1',
    description: 'Details',
    highlight: 3,
    permissions: { write: true },
  },
  { id: 2, group: 'Second', name: 'Two', link: '?sport=2', permissions: { write: false } },
  { id: 3, group: 'First', name: 'Three', link: '?sport=3', permissions: { write: true } },
]

async function setup(path = '/statistics/links') {
  const router = createRouter({
    history: createMemoryHistory('/new/'),
    routes: [
      { path: '/statistics', name: 'statistics', component: {} },
      { path: '/statistics/links/:id?', name: 'statistics-links', component: {} },
    ],
  })
  await router.push(path)
  const wrapper = mountWithDefaults(StatisticsLinks, {
    global: {
      plugins: [router],
      stubs: {
        QDialog: { props: ['modelValue'], template: '<div v-if="modelValue"><slot /></div>' },
      },
    },
  })
  await flushPromises()
  return { wrapper, router }
}

enableAutoUnmount(afterEach)
describe('StatisticsLinks', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockLocale.value = 'en'
    app.user.is_authenticated = false
    app.user.is_staff = false
    app.editMode = false
    getStatisticsLinks.mockResolvedValue(links)
  })

  it('groups links in API order and opens a deep-linked search', async () => {
    const { wrapper, router } = await setup('/statistics/links/1')
    expect(wrapper.findAll('.groups section').map((section) => section.find('h2').text())).toEqual([
      'First',
      'Second',
    ])
    expect(wrapper.find('.results').text()).toContain('One Details 3 ?sport=1')
    expect(wrapper.find('a[href="/new/statistics/links/2"]').exists()).toBe(true)
    await router.push('/statistics/links/2')
    await flushPromises()
    expect(wrapper.find('.results').text()).toContain('Two')
    expect(wrapper.findAll('button')).toHaveLength(0)
  })

  it('reports loading failures, retry, empty and missing link states', async () => {
    getStatisticsLinks.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce([])
    const { wrapper } = await setup('/statistics/links/99')
    expect(wrapper.find('[role="alert"]').text()).toContain('error_loading')
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('stats.links_empty')
    expect(wrapper.text()).toContain('stats.link_missing')
  })

  it('allows staff in edit mode to confirm deletion of permitted links', async () => {
    app.user.is_staff = true
    app.editMode = true
    deleteStatisticsLink.mockResolvedValueOnce(undefined)
    getStatisticsLinks.mockResolvedValueOnce(links).mockResolvedValueOnce([links[1], links[2]])
    const { wrapper, router } = await setup('/statistics/links/1')
    expect(wrapper.findAll('button')).toHaveLength(2)
    await wrapper.findAll('button')[0]!.trigger('click')
    expect(wrapper.text()).toContain('stats.delete_confirm')
    await wrapper.findAll('button').at(-1)!.trigger('click')
    await flushPromises()
    expect(deleteStatisticsLink).toHaveBeenCalledWith(1)
    expect(router.currentRoute.value.path).toBe('/statistics/links')
    expect(wrapper.text()).not.toContain('One')
  })

  it('shows permission errors when a delete is rejected', async () => {
    app.user.is_staff = true
    app.editMode = true
    deleteStatisticsLink.mockRejectedValueOnce({ isAxiosError: true, response: { status: 403 } })
    const { wrapper } = await setup()
    await wrapper.find('button').trigger('click')
    await wrapper.findAll('button').at(-1)!.trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('stats.permission_denied')
    expect(wrapper.text()).toContain('One')
  })

  it('hides deletion without edit mode and reloads the list when language changes', async () => {
    app.user.is_staff = true
    const { wrapper } = await setup()
    expect(wrapper.findAll('button')).toHaveLength(0)
    mockLocale.value = 'fi'
    await flushPromises()
    expect(getStatisticsLinks).toHaveBeenCalledTimes(2)
  })

  it('shows visibility to staff in edit mode independently of link update permission', async () => {
    getStatisticsLinks.mockResolvedValue([
      { ...links[0], public: true },
      { ...links[1], public: false },
    ])
    app.user.is_staff = true
    app.editMode = true
    const { wrapper } = await setup()
    expect(wrapper.findAll('.link-visibility').map((item) => item.text())).toEqual([
      'competition.visibility: competition.public',
      'competition.visibility: competition.hidden',
    ])
    app.user.is_staff = false
    const guest = await setup()
    expect(guest.wrapper.find('.link-visibility').exists()).toBe(false)
  })

  it('allows cancelling deletion without making a request', async () => {
    app.user.is_staff = true
    app.editMode = true
    const { wrapper } = await setup()
    await wrapper.find('button').trigger('click')
    await wrapper.findAll('button').at(-2)!.trigger('click')
    expect(deleteStatisticsLink).not.toHaveBeenCalled()
    expect(wrapper.text()).not.toContain('stats.delete_confirm')
  })

  it('reports an unexpected deletion failure', async () => {
    app.user.is_staff = true
    app.editMode = true
    deleteStatisticsLink.mockRejectedValueOnce(new Error('network'))
    const { wrapper } = await setup()
    await wrapper.find('button').trigger('click')
    await wrapper.findAll('button').at(-1)!.trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('stats.delete_failed')
  })

  it('updates visibility and order and reloads the server ordering', async () => {
    app.user.is_staff = true
    app.editMode = true
    const editable = {
      ...links[0]!,
      public: true,
      order: 1,
      permissions: { update: true, write: true },
    }
    const updated = { ...editable, public: false, order: -3 }
    getStatisticsLinks
      .mockResolvedValueOnce([editable, links[2]])
      .mockResolvedValueOnce([links[2], updated])
    updateStatisticsLink.mockResolvedValueOnce(updated)
    const { wrapper } = await setup()
    await wrapper.find('button[aria-label="stats.edit_settings: One"]').trigger('click')
    const form = wrapper.find('form[aria-label="stats.edit_settings: One"]')
    await form.find('[role="switch"]').trigger('click')
    await form.find('#statistics-link-order-1').setValue('-3')
    await form.trigger('submit')
    await flushPromises()
    expect(updateStatisticsLink).toHaveBeenCalledWith(1, {
      name: 'One',
      group: 'First',
      description: 'Details',
      highlight: 3,
      public: false,
      order: -3,
    })
    expect(wrapper.findAll('.groups li > a').map((link) => link.text())).toEqual(['Three', 'One'])
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.find('[aria-live="polite"]').text()).toContain('stats.settings_saved')
  })

  it('gates editing on staff, edit mode, and per-link update permission', async () => {
    const editable = { ...links[0]!, permissions: { update: true, write: true } }
    getStatisticsLinks.mockResolvedValue([editable, links[1]])
    app.user.is_staff = true
    const first = await setup()
    expect(first.wrapper.find('button[aria-label^="stats.edit_settings"]').exists()).toBe(false)
    app.editMode = true
    const second = await setup()
    expect(second.wrapper.findAll('button[aria-label^="stats.edit_settings"]')).toHaveLength(1)
    app.user.is_staff = false
    const third = await setup()
    expect(third.wrapper.find('button[aria-label^="stats.edit_settings"]').exists()).toBe(false)
  })

  it('updates all editable fields and refreshes the selected link and group', async () => {
    app.user.is_staff = true
    app.editMode = true
    const editable = { ...links[0]!, public: true, order: 0, permissions: { update: true } }
    const updated = {
      ...editable,
      name: 'Updated',
      group: 'New group',
      description: 'New description',
      highlight: 2,
    }
    getStatisticsLinks.mockResolvedValueOnce([editable]).mockResolvedValueOnce([updated])
    updateStatisticsLink.mockResolvedValueOnce(updated)
    const { wrapper } = await setup('/statistics/links/1')
    await wrapper.find('button[aria-label="stats.edit_settings: One"]').trigger('click')
    const form = wrapper.find('form')
    await form.find('#statistics-link-name-1').setValue('Updated')
    await form.find('#statistics-link-group-1').setValue('New group')
    await form.find('#statistics-link-description-1').setValue('New description')
    await form.find('#statistics-link-highlight-1').setValue('2')
    await form.trigger('submit')
    await flushPromises()
    expect(updateStatisticsLink).toHaveBeenCalledWith(1, {
      name: 'Updated',
      group: 'New group',
      description: 'New description',
      highlight: 2,
      public: true,
      order: 0,
    })
    expect(wrapper.find('h2').text()).toBe('New group')
    expect(wrapper.find('.results').text()).toContain('Updated New description 2')
  })

  it('validates names and highlight, and permits clearing highlight', async () => {
    app.user.is_staff = true
    app.editMode = true
    const editable = { ...links[0]!, permissions: { update: true } }
    getStatisticsLinks.mockResolvedValue([editable])
    updateStatisticsLink.mockResolvedValue(editable)
    const { wrapper } = await setup()
    await wrapper.find('button[aria-label="stats.edit_settings: One"]').trigger('click')
    const form = wrapper.find('form')
    await form.find('#statistics-link-name-1').setValue(' ')
    await form.trigger('submit')
    expect(form.find('[role="alert"]').text()).toContain('stats.link_name_group_invalid')
    await form.find('#statistics-link-name-1').setValue('One')
    await form.find('#statistics-link-highlight-1').setValue('32768')
    await form.trigger('submit')
    expect(form.find('[role="alert"]').text()).toContain('stats.highlight_invalid')
    expect(updateStatisticsLink).not.toHaveBeenCalled()
    await form.find('#statistics-link-highlight-1').setValue('')
    await form.trigger('submit')
    await flushPromises()
    expect(updateStatisticsLink).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ highlight: null }),
    )
  })

  it('disables editing and deletion while an update is pending', async () => {
    app.user.is_staff = true
    app.editMode = true
    const editable = {
      ...links[0]!,
      public: true,
      order: 0,
      permissions: { update: true, write: true },
    }
    getStatisticsLinks.mockResolvedValue([editable])
    let finish!: (value: typeof editable) => void
    updateStatisticsLink.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const { wrapper } = await setup()
    await wrapper.find('button[aria-label="stats.edit_settings: One"]').trigger('click')
    const form = wrapper.find('form')
    await form.trigger('submit')
    expect(form.text()).toContain('stats.saving')
    expect(
      wrapper.find('button[aria-label="stats.delete: One"]').attributes('disabled'),
    ).toBeDefined()
    await form.trigger('submit')
    expect(updateStatisticsLink).toHaveBeenCalledOnce()
    finish(editable)
    await flushPromises()
  })

  it('preserves the draft on denied updates and rejects invalid orders', async () => {
    app.user.is_staff = true
    app.editMode = true
    const editable = {
      ...links[0]!,
      public: true,
      order: 1,
      permissions: { update: true, write: true },
    }
    getStatisticsLinks.mockResolvedValue([editable])
    updateStatisticsLink.mockRejectedValueOnce({ isAxiosError: true, response: { status: 403 } })
    const { wrapper } = await setup()
    await wrapper.find('button[aria-label="stats.edit_settings: One"]').trigger('click')
    const form = wrapper.find('form')
    await form.find('#statistics-link-order-1').setValue('32768')
    await form.trigger('submit')
    expect(form.find('[role="alert"]').text()).toContain('stats.link_order_invalid')
    expect(updateStatisticsLink).not.toHaveBeenCalled()
    await form.find('#statistics-link-order-1').setValue('7')
    await form.trigger('submit')
    await flushPromises()
    expect(form.find('[role="alert"]').text()).toContain('stats.permission_denied')
    expect((form.find('#statistics-link-order-1').element as HTMLInputElement).value).toBe('7')
    expect(getStatisticsLinks).toHaveBeenCalledTimes(1)
    updateStatisticsLink.mockRejectedValueOnce(new Error('network'))
    await form.trigger('submit')
    await flushPromises()
    expect(form.find('[role="alert"]').text()).toContain('stats.update_failed')
    await form.findAll('button').at(-1)!.trigger('click')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  describe('using saved search terms as a base', () => {
    const baseLinks = [
      { id: 4, group: 'G', name: 'Full', link: '?sport=1&category=3&limit=100', permissions: {} },
      { id: 5, group: 'G', name: 'Gendered', link: '?sport=1&gender=W', permissions: {} },
      { id: 6, group: 'G', name: 'No sport', link: '?category=3', permissions: {} },
    ]
    const baseButton = (wrapper: Awaited<ReturnType<typeof setup>>['wrapper'], name: string) =>
      wrapper.find(`button[aria-label="stats.use_as_base: ${name}"]`)

    beforeEach(() => {
      getStatisticsLinks.mockResolvedValue(baseLinks)
      app.user.is_authenticated = true
      app.user.is_staff = true
      app.editMode = true
    })

    it('fills in a new search from the saved terms without running it', async () => {
      const { wrapper, router } = await setup()
      expect(baseButton(wrapper, 'No sport').exists()).toBe(false)

      await baseButton(wrapper, 'Full').trigger('click')
      await flushPromises()

      expect(router.currentRoute.value.name).toBe('statistics')
      expect(router.currentRoute.value.query).toEqual({
        sport: '1',
        category: '3',
        max_results: '100',
      })
    })

    it('asks before leaving out terms the search form cannot hold', async () => {
      const { wrapper, router } = await setup()
      await baseButton(wrapper, 'Gendered').trigger('click')
      const dialog = wrapper.get('#statistics-base-title')
      expect(dialog.text()).toBe('stats.base_omitted')
      expect(router.currentRoute.value.name).toBe('statistics-links')

      const cancel = wrapper.findAll('button').find((button) => button.text() === 'stats.cancel')
      await cancel!.trigger('click')
      expect(wrapper.find('#statistics-base-title').exists()).toBe(false)

      await baseButton(wrapper, 'Gendered').trigger('click')
      const proceed = wrapper
        .findAll('button')
        .find((button) => button.text() === 'stats.base_continue')
      await proceed!.trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.query).toEqual({ sport: '1' })
    })

    it.each([
      ['outside edit mode', () => (app.editMode = false)],
      ['without permission to create links', () => (app.user.is_staff = false)],
      ['while the user is loading', () => (app.userStatus = 'loading')],
    ])('is not offered %s', async (_state, change) => {
      change()
      const { wrapper } = await setup()
      expect(baseButton(wrapper, 'Full').exists()).toBe(false)
      app.userStatus = 'ready'
    })
  })
})
