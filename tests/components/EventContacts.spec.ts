import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mountWithDefaults } from '../support/mount'
import type { components } from '@/services/kiti/schema'
import { fakeEvent } from '../fixtures/events'
import { mockLocale } from '../support/i18n'
import { resetStoreMock, setMockEditMode, setMockUser } from '../support/stores'
import { staffUser, authenticatedUser } from '../fixtures/users'

const { getContacts, deleteContact, getManagedOrganizations } = vi.hoisted(() => ({
  getContacts: vi.fn(),
  deleteContact: vi.fn(),
  getManagedOrganizations: vi.fn(),
}))
vi.mock('@/services/kiti/events', () => ({
  default: { getEventContacts: getContacts, deleteEventContact: deleteContact },
}))
vi.mock('@/services/kiti/info', () => ({ getManagedOrganizations }))
vi.mock('@/components/EventContactForm.vue', () => ({
  default: {
    props: ['eventId'],
    emits: ['created'],
    template:
      '<div class="contact-form-stub"><input /><button @click="$emit(\'created\')">create</button></div>',
  },
}))

import EventContacts from '@/components/EventContacts.vue'

enableAutoUnmount(afterEach)

const contact: components['schemas']['EventContact'] = {
  id: 1,
  event: 42,
  event_info: fakeEvent,
  type: 'manager',
  first_name: 'Test',
  last_name: 'Person',
  email: 'test@example.test',
  phone: '123456789',
  athlete_info: {
    id: 1,
    first_name: 'Test',
    last_name: 'Person',
    organization: 1,
    organization_info: fakeEvent.organization_info,
    sport_id: '123',
    info: [
      { id: 1, athlete: 1, sport: null, type: 'merit', value: 'Judge', permissions: {} },
      { id: 2, athlete: 1, sport: null, type: 'other', value: 'Hidden', permissions: {} },
    ],
  },
}

describe('EventContacts', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockLocale.value = 'en'
    resetStoreMock()
    getManagedOrganizations.mockResolvedValue([fakeEvent.organization_info])
    getContacts.mockResolvedValue({ count: 1, results: [contact] })
  })

  it('reloads the current contacts page in the new language', async () => {
    getContacts.mockResolvedValue({ count: 21, results: [contact] })
    const wrapper = mountWithDefaults(EventContacts, { props: { eventId: 42 } })
    await flushPromises()
    await wrapper.findAll('button')[1]!.trigger('click')
    await flushPromises()
    getContacts.mockResolvedValueOnce({ count: 21, results: [{ ...contact, first_name: 'Uusi' }] })
    mockLocale.value = 'fi'
    await flushPromises()
    expect(getContacts).toHaveBeenLastCalledWith({ event: 42, limit: 20, offset: 20 })
    expect(wrapper.text()).toContain('Uusi')
    wrapper.unmount()
    mockLocale.value = 'en'
  })

  it('loads and displays contact information and merits', async () => {
    const wrapper = mountWithDefaults(EventContacts, { props: { eventId: 42 } })
    await flushPromises()
    expect(getContacts).toHaveBeenCalledWith({ event: 42, limit: 20, offset: 0 })
    expect(wrapper.text()).toContain('Test Person')
    expect(wrapper.text()).toContain('contact.manager')
    expect(wrapper.text()).toContain('test@example.test')
    expect(wrapper.text()).toContain('123456789')
    expect(wrapper.text()).toContain('Judge')
    expect(wrapper.text()).not.toContain('Hidden')
  })

  it('links contacts with an athlete to their profile and leaves other names as text', async () => {
    const router = createRouter({
      history: createMemoryHistory('/new/'),
      routes: [
        { path: '/', component: {} },
        { path: '/athletes/:id', name: 'athlete-details', component: {} },
      ],
    })
    await router.push('/')
    getContacts.mockResolvedValue({
      count: 2,
      results: [
        { ...contact, athlete: 7 },
        { ...contact, id: 2, athlete: null, first_name: 'Other' },
      ],
    })
    const wrapper = mountWithDefaults(EventContacts, {
      props: { eventId: 42 },
      global: { plugins: [router] },
    })
    await flushPromises()
    const contacts = wrapper.findAll('.contact-item')
    expect(contacts[0]!.find('a').attributes('href')).toBe('/new/athletes/7')
    expect(contacts[0]!.find('a').text()).toBe('Test Person')
    expect(contacts[1]!.find('a').exists()).toBe(false)
    expect(contacts[1]!.text()).toContain('Other Person')
    await contacts[0]!.find('a').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/athletes/7')
  })

  it('shows loading and empty states', async () => {
    let resolve!: (value: { count: number; results: [] }) => void
    getContacts.mockReturnValue(
      new Promise((done) => {
        resolve = done
      }),
    )
    const wrapper = mountWithDefaults(EventContacts, { props: { eventId: 42 } })
    expect(wrapper.text()).toContain('contact.loading')
    resolve({ count: 0, results: [] })
    await flushPromises()
    expect(wrapper.text()).toContain('contact.empty')
  })

  it('shows failures and allows retry', async () => {
    getContacts.mockRejectedValueOnce(new Error('403'))
    const wrapper = mountWithDefaults(EventContacts, { props: { eventId: 42 } })
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Test Person')
  })

  it('requests subsequent and previous pages', async () => {
    getContacts.mockResolvedValue({ count: 21, results: [contact] })
    const wrapper = mountWithDefaults(EventContacts, { props: { eventId: 42 } })
    await flushPromises()
    await wrapper.findAll('button')[1]!.trigger('click')
    await flushPromises()
    expect(getContacts).toHaveBeenLastCalledWith({ event: 42, limit: 20, offset: 20 })
    await wrapper.findAll('button')[0]!.trigger('click')
    await flushPromises()
    expect(getContacts).toHaveBeenLastCalledWith({ event: 42, limit: 20, offset: 0 })
  })

  it('ignores stale responses when the event changes', async () => {
    let resolve!: (value: { count: number; results: (typeof contact)[] }) => void
    getContacts.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    getContacts.mockResolvedValueOnce({ count: 0, results: [] })
    const wrapper = mountWithDefaults(EventContacts, { props: { eventId: 42 } })
    await wrapper.setProps({ eventId: 43 })
    await flushPromises()
    resolve({ count: 1, results: [contact] })
    await flushPromises()
    expect(wrapper.text()).not.toContain('Test Person')
    expect(wrapper.text()).toContain('contact.empty')
  })

  it('only enables management for organizers, area managers and staff', async () => {
    setMockEditMode(true)
    const wrapper = mountWithDefaults(EventContacts, {
      props: { eventId: 42, event: { ...fakeEvent, locked: false } },
    })
    await flushPromises()
    expect(getManagedOrganizations).toHaveBeenCalledWith(true)
    expect(wrapper.text()).toContain('contact.remove')
    await wrapper.setProps({ event: { ...fakeEvent, locked: true } })
    expect(wrapper.text()).not.toContain('contact.remove')
    setMockUser({ ...authenticatedUser, area_manager: [1] })
    await flushPromises()
    expect(wrapper.text()).toContain('contact.remove')
    setMockUser(staffUser)
    await flushPromises()
    expect(wrapper.text()).toContain('contact.remove')
    setMockEditMode(false)
    await flushPromises()
    expect(wrapper.text()).not.toContain('contact.remove')
  })

  it('confirms and deletes contacts, handles failures, and refreshes the list', async () => {
    setMockEditMode(true)
    setMockUser(staffUser)
    deleteContact.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined)
    const wrapper = mountWithDefaults(EventContacts, { props: { eventId: 42, event: fakeEvent } })
    await flushPromises()
    await wrapper.get('[aria-label="contact.remove_named"]').trigger('click')
    expect(deleteContact).not.toHaveBeenCalled()
    await wrapper.find('fieldset.native-fieldset button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('contact.remove_error')
    await wrapper.find('fieldset.native-fieldset button').trigger('click')
    await flushPromises()
    expect(deleteContact).toHaveBeenCalledWith(1)
    expect(getContacts).toHaveBeenCalledTimes(2)
    expect(wrapper.find('fieldset.native-fieldset').exists()).toBe(false)
  })

  it('reports and retries organization permission loading', async () => {
    setMockEditMode(true)
    getManagedOrganizations.mockRejectedValueOnce(new Error('offline'))
    const wrapper = mountWithDefaults(EventContacts, {
      props: { eventId: 42, event: { ...fakeEvent, locked: false } },
    })
    await flushPromises()
    expect(wrapper.text()).toContain('contact.permission_error')
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('contact.remove')
  })

  it('does not enable contacts for a sport manager who does not manage the organization', async () => {
    setMockEditMode(true)
    setMockUser({ ...authenticatedUser, sport_manager: [1] })
    getManagedOrganizations.mockResolvedValue([])
    const wrapper = mountWithDefaults(EventContacts, {
      props: { eventId: 42, event: { ...fakeEvent, locked: false, permissions: { update: true } } },
    })
    await flushPromises()
    expect(wrapper.text()).not.toContain('contact.remove')
    expect(wrapper.text()).not.toContain('create')
  })

  it('shows the contact form only after the user chooses to add a contact', async () => {
    setMockEditMode(true)
    setMockUser(staffUser)
    const wrapper = mountWithDefaults(EventContacts, {
      props: { eventId: 42, event: fakeEvent },
      attachTo: document.body,
    })
    await flushPromises()
    const addButton = () => wrapper.findAll('button').find((b) => b.text() === 'contact.add')

    expect(wrapper.find('.contact-form-stub').exists()).toBe(false)
    await addButton()!.trigger('click')
    await flushPromises()
    expect(wrapper.find('.contact-form-stub').exists()).toBe(true)
    expect(document.activeElement).toBe(wrapper.get('.contact-form-stub input').element)
    expect(addButton()).toBeUndefined()

    await wrapper.get('.contact-form-stub button').trigger('click')
    await flushPromises()
    expect(getContacts).toHaveBeenCalledTimes(2)
    expect(wrapper.find('.contact-form-stub').exists()).toBe(true)

    const close = wrapper.findAll('button').find((b) => b.text() === 'contact.close_form')!
    await close.trigger('click')
    await flushPromises()
    expect(wrapper.find('.contact-form-stub').exists()).toBe(false)
    expect(document.activeElement).toBe(addButton()!.element)
  })

  it('hides an open contact form when the event changes or editing ends', async () => {
    setMockEditMode(true)
    setMockUser(staffUser)
    const wrapper = mountWithDefaults(EventContacts, { props: { eventId: 42, event: fakeEvent } })
    await flushPromises()
    const open = async () => {
      await wrapper
        .findAll('button')
        .find((b) => b.text() === 'contact.add')!
        .trigger('click')
      await flushPromises()
      expect(wrapper.find('.contact-form-stub').exists()).toBe(true)
    }

    await open()
    await wrapper.setProps({ eventId: 43, event: { ...fakeEvent, id: 43 } })
    await flushPromises()
    expect(wrapper.find('.contact-form-stub').exists()).toBe(false)

    await open()
    setMockEditMode(false)
    await flushPromises()
    setMockEditMode(true)
    await flushPromises()
    expect(wrapper.find('.contact-form-stub').exists()).toBe(false)
  })
})
