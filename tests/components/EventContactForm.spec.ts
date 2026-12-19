import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithDefaults } from '../support/mount'

const { getAthletes, getSports, createEventContact } = vi.hoisted(() => ({
  getAthletes: vi.fn(),
  getSports: vi.fn(),
  createEventContact: vi.fn(),
}))
vi.mock('@/services/kiti/athletes', () => ({ getAthletes }))
vi.mock('@/services/kiti/competitions', () => ({ getSports }))
vi.mock('@/services/kiti/events', () => ({ default: { createEventContact } }))
import EventContactForm from '@/components/EventContactForm.vue'

const athlete = {
  id: 7,
  first_name: 'Ada',
  last_name: 'Example',
  sport_id: '123',
  organization_info: { name: 'Club' },
  info: [{ id: 1, type: 'merit', value: 'Judge' }],
}

enableAutoUnmount(afterEach)
describe('EventContactForm', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    getSports.mockResolvedValue([{ id: 2, name: 'Rifle' }])
    getAthletes.mockResolvedValue({ count: 21, results: [athlete] })
    createEventContact.mockResolvedValue({})
  })

  it('searches and selects an athlete, then creates a contact', async () => {
    const wrapper = mountWithDefaults(EventContactForm, { props: { eventId: 42 } })
    await flushPromises()
    const searchForm = wrapper.findAll('form')[0]!
    await searchForm.find('input').setValue('Ada')
    await searchForm.find('select').setValue('2')
    await searchForm.trigger('submit')
    await flushPromises()
    expect(getAthletes).toHaveBeenCalledWith({
      search: 'Ada',
      limit: 20,
      page: 1,
      sport: 2,
      info: 'merit',
    })
    expect(wrapper.text()).toContain('Judge')
    await wrapper
      .findAll('button')
      .find((button) => button.text().includes('Ada Example'))!
      .trigger('click')
    const form = wrapper.findAll('form')[1]!
    await form.find('select').setValue('manager')
    expect(form.find('input').attributes('readonly')).toBeDefined()
    await form.trigger('submit')
    await flushPromises()
    expect(createEventContact).toHaveBeenCalledWith({
      event: 42,
      type: 'manager',
      athlete: 7,
      first_name: 'Ada',
      last_name: 'Example',
      email: '',
      phone: '',
    })
    expect(wrapper.emitted('created')).toHaveLength(1)
    expect(wrapper.text()).toContain('contact.created')
  })

  it('supports manual contacts and displays validation and permission errors without losing the draft', async () => {
    const error = new AxiosError('validation', undefined, undefined, undefined, {
      status: 400,
      statusText: '',
      headers: {},
      config: { headers: undefined! },
      data: { phone: ['Invalid phone'] },
    })
    const denied = new AxiosError('forbidden', undefined, undefined, undefined, {
      status: 403,
      statusText: '',
      headers: {},
      config: { headers: undefined! },
      data: {},
    })
    createEventContact.mockRejectedValueOnce(error).mockRejectedValueOnce(denied)
    const wrapper = mountWithDefaults(EventContactForm, { props: { eventId: 42 } })
    await flushPromises()
    const form = wrapper.findAll('form')[1]!
    await form.find('select').setValue('contact')
    await form.findAll('input')[0]!.setValue('A')
    await form.findAll('input')[1]!.setValue('B')
    await form.trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Invalid phone')
    await form.trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('contact.denied')
    expect((form.find('input').element as HTMLInputElement).value).toBe('A')
    expect(createEventContact.mock.calls[0]![0]).toMatchObject({ athlete: null, event: 42 })
  })

  it('handles reference and search errors with retries and paginates results', async () => {
    getSports
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue([{ id: 2, name: 'Rifle' }])
    getAthletes.mockRejectedValueOnce(new Error('offline'))
    const wrapper = mountWithDefaults(EventContactForm, { props: { eventId: 42 } })
    await flushPromises()
    expect(wrapper.text()).toContain('competition.sports_error')
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    await wrapper.find('form input').setValue('Ada')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('error_loading')
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((button) => button.text() === 'stats.next')!
      .trigger('click')
    await flushPromises()
    expect(getAthletes).toHaveBeenLastCalledWith({ search: 'Ada', limit: 20, page: 2 })
  })

  it('prevents duplicate writes and ignores responses for another event', async () => {
    let resolve!: (value: object) => void
    createEventContact.mockReturnValue(
      new Promise((done) => {
        resolve = done
      }),
    )
    const wrapper = mountWithDefaults(EventContactForm, { props: { eventId: 42 } })
    await flushPromises()
    const form = wrapper.findAll('form')[1]!
    await form.find('select').setValue('contact')
    await form.trigger('submit')
    await form.trigger('submit')
    expect(createEventContact).toHaveBeenCalledTimes(1)
    await wrapper.setProps({ eventId: 43 })
    resolve({})
    await flushPromises()
    expect(wrapper.emitted('created')).toBeUndefined()
  })

  it('lists sport search results that include an athlete without an organization', async () => {
    getAthletes.mockResolvedValue({
      count: 2,
      results: [athlete, { ...athlete, id: 8, first_name: 'Bea', organization_info: null }],
    })
    const wrapper = mountWithDefaults(EventContactForm, { props: { eventId: 42 } })
    await flushPromises()
    const searchForm = wrapper.findAll('form')[0]!
    await searchForm.find('select').setValue('2')
    await searchForm.trigger('submit')
    await flushPromises()

    expect(getAthletes).toHaveBeenCalledWith({
      search: '',
      limit: 20,
      page: 1,
      sport: 2,
      info: 'merit',
    })
    expect(wrapper.text()).not.toContain('athlete_page.loading')
    expect(wrapper.text()).toContain('Ada Example (123)')
    expect(wrapper.text()).toContain('Bea Example (123)')
  })
})
