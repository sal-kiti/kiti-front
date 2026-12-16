import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QInput, QSelect } from 'quasar'
import DivariCompetitionCreate from '@/pages/DivariCompetitionCreate.vue'
import { httpError } from '../support/axios'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  createDivariCompetition: vi.fn(),
  getManagedOrganizations: vi.fn(),
}))

vi.mock('vue-router', async () => {
  const actual = await vi.importActual<typeof import('vue-router')>('vue-router')
  return {
    ...actual,
    useRouter: () => ({ push: mocks.push }),
  }
})

vi.mock('@/services/kiti/divari', () => ({
  createDivariCompetition: mocks.createDivariCompetition,
}))
vi.mock('@/services/kiti/info', () => ({ getManagedOrganizations: mocks.getManagedOrganizations }))
vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

enableAutoUnmount(afterEach)

async function mountAndFill() {
  const wrapper = mount(DivariCompetitionCreate)
  await flushPromises()
  wrapper.findComponent(QSelect).vm.$emit('update:modelValue', 'Test club')
  wrapper.findComponent(QInput).vm.$emit('update:modelValue', '2025-03-01')
  await flushPromises()
  return wrapper
}

async function submit(wrapper: Awaited<ReturnType<typeof mountAndFill>>) {
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

describe('DivariCompetitionCreate', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.getManagedOrganizations.mockResolvedValue([{ id: 1, name: 'Test club' }])
  })

  it('creates the competition and opens its import page', async () => {
    mocks.createDivariCompetition.mockResolvedValue({ id: 9 })
    const wrapper = await mountAndFill()
    await submit(wrapper)

    expect(mocks.createDivariCompetition).toHaveBeenCalledWith({
      organization: 'Test club',
      date: '2025-03-01',
    })
    expect(mocks.push).toHaveBeenCalledWith({ name: 'divari-import', params: { id: 9 } })
  })

  it('keeps the form and shows backend validation and permission errors', async () => {
    mocks.createDivariCompetition
      .mockRejectedValueOnce(
        httpError(400, { non_field_errors: ['Cannot create a future competition.'] }),
      )
      .mockRejectedValueOnce(httpError(403))
      .mockRejectedValueOnce(httpError(500))
    const wrapper = await mountAndFill()

    await submit(wrapper)
    expect(wrapper.find('[role="alert"]').text()).toBe('Cannot create a future competition.')
    expect(wrapper.find('form').exists()).toBe(true)

    await submit(wrapper)
    expect(wrapper.find('[role="alert"]').text()).toBe('divari.create_denied')

    await submit(wrapper)
    expect(wrapper.find('[role="alert"]').text()).toBe('divari.create_failed')
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('explains when the user manages no organisations', async () => {
    mocks.getManagedOrganizations.mockResolvedValue([])
    const wrapper = mount(DivariCompetitionCreate)
    await flushPromises()

    expect(wrapper.text()).toContain('divari.no_organizations')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('shows a retryable load error', async () => {
    mocks.getManagedOrganizations.mockRejectedValueOnce(httpError(500))
    const wrapper = mount(DivariCompetitionCreate)
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain('error_loading')

    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('form').exists()).toBe(true)
  })
})
