import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { components } from '@/services/kiti/schema'
import { fakeCompetition } from '../fixtures/competitions'
import { createMockRoute } from '../support/router'
import { mountWithDefaults } from '../support/mount'
import { resetStoreMock, setMockEditMode, setMockUser } from '../support/stores'
import { authenticatedUser } from '../fixtures/users'

const route = reactive(createMockRoute({ params: { id: '10' } }))
const mocks = vi.hoisted(() => ({
  getResult: vi.fn(),
  getCompetition: vi.fn(),
  getCompetitionResultTypes: vi.fn(),
  updateResult: vi.fn(),
  deleteResult: vi.fn(),
  routerPush: vi.fn(),
}))

vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({ push: mocks.routerPush }),
}))
vi.mock('@/services/kiti/competitions', () => ({
  getCompetition: mocks.getCompetition,
  getCompetitionResultTypes: mocks.getCompetitionResultTypes,
}))
vi.mock('@/services/kiti/results', () => ({
  getResult: mocks.getResult,
  updateResult: mocks.updateResult,
  deleteResult: mocks.deleteResult,
}))

import ResultEdit from '@/pages/ResultEdit.vue'

enableAutoUnmount(afterEach)

const partial = {
  id: 20,
  type: 7,
  order: 1,
  value: '9.5',
  decimals: 1,
  code: '',
  time: null,
  text: null,
  permissions: {},
} as components['schemas']['ResultPartialNested']
const result = {
  id: 10,
  competition: 1,
  category: 2,
  athlete: 4,
  team_members: [],
  first_name: 'Ada',
  last_name: 'Example',
  organization: 3,
  result: '90',
  decimals: 0,
  result_code: '',
  position: 1,
  position_pre: null,
  approved: false,
  public: true,
  info: '',
  team: false,
  partial: [partial],
  permissions: { update: true },
} as components['schemas']['Result']
const resultType = {
  id: 7,
  competition_type: 1,
  name: 'Series',
  abbreviation: 'part',
  type: 'vt',
  permissions: {},
} as components['schemas']['CompetitionResultType']
const resultTypes = [
  resultType,
  { ...resultType, id: 8, name: 'Time', type: 'time' },
  { ...resultType, id: 9, name: 'Text', type: 'text' },
  { ...resultType, id: 10, name: 'Value', type: 'value' },
] as components['schemas']['CompetitionResultType'][]

function mountPage() {
  return mountWithDefaults(ResultEdit, {
    global: {
      stubs: {
        QDialog: {
          props: ['modelValue'],
          template: '<div v-if="modelValue" role="dialog"><slot /></div>',
        },
      },
    },
  })
}

describe('ResultEdit', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    resetStoreMock()
    route.params = { id: '10' }
    mocks.getResult.mockResolvedValue(result)
    mocks.getCompetition.mockResolvedValue(fakeCompetition)
    mocks.getCompetitionResultTypes.mockResolvedValue(resultTypes)
    mocks.updateResult.mockResolvedValue(result)
    mocks.deleteResult.mockResolvedValue(undefined)
    mocks.routerPush.mockResolvedValue(undefined)
  })

  it('only shows the editor when edit mode and the result update permission are present', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.getResult.mockResolvedValueOnce({ ...result, permissions: { update: false } })
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('result_edit.permission_denied')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('saves result fields and nested partial results, then returns to the competition', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.text()).toContain('Test competition')
    expect(wrapper.text()).toContain('Ada Example')

    const resultInput = wrapper
      .findAllComponents({ name: 'QInput' })
      .find((input) => input.props('label') === 'result_edit.result')
    await resultInput?.vm.$emit('update:modelValue', '95')
    const decimalInput = wrapper
      .findAllComponents({ name: 'QInput' })
      .find((input) => input.props('label') === 'result_edit.decimals')
    await decimalInput?.vm.$emit('update:modelValue', 1)
    const codeInput = wrapper
      .findAllComponents({ name: 'QInput' })
      .find((input) => input.props('label') === 'result_edit.result_code')
    await codeInput?.vm.$emit('update:modelValue', '')
    const positionInput = wrapper
      .findAllComponents({ name: 'QInput' })
      .find((input) => input.props('label') === 'result_edit.position')
    await positionInput?.vm.$emit('update:modelValue', 2)
    const preliminaryPositionInput = wrapper
      .findAllComponents({ name: 'QInput' })
      .find((input) => input.props('label') === 'result_edit.position_pre')
    await preliminaryPositionInput?.vm.$emit('update:modelValue', 3)
    const infoInput = wrapper
      .findAllComponents({ name: 'QInput' })
      .find((input) => input.props('label') === 'result_edit.info')
    await infoInput?.vm.$emit('update:modelValue', 'Final')
    const partialOrder = wrapper
      .findAllComponents({ name: 'QInput' })
      .find((input) => input.props('label') === 'result_edit.partial_order')
    await partialOrder?.vm.$emit('update:modelValue', 1)
    const partialValue = wrapper
      .findAllComponents({ name: 'QInput' })
      .find((input) => input.props('label') === 'result_edit.partial_value')
    await partialValue?.vm.$emit('update:modelValue', '10,5')
    const partialDecimals = wrapper
      .findAllComponents({ name: 'QInput' })
      .find((input) => input.props('label') === 'result_edit.partial_decimals')
    await partialDecimals?.vm.$emit('update:modelValue', 1)
    const partialCode = wrapper
      .findAllComponents({ name: 'QInput' })
      .find((input) => input.props('label') === 'result_edit.partial_code')
    await partialCode?.vm.$emit('update:modelValue', 'X')
    const partialTime = wrapper
      .findAllComponents({ name: 'QInput' })
      .find((input) => input.props('label') === 'result_edit.partial_time')
    await partialTime?.vm.$emit('update:modelValue', '1:02')
    await wrapper
      .findAllComponents({ name: 'QBtn' })
      .find((button) => button.props('label') === 'result_edit.add_partial')
      ?.trigger('click')
    const partialType = wrapper
      .findAllComponents({ name: 'QSelect' })
      .filter((select) => select.props('label') === 'result_edit.partial_type')[1]
    await partialType?.vm.$emit('update:modelValue', 7)
    await wrapper.find('[aria-label="result_edit.remove_partial 2"]').trigger('click')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(mocks.updateResult).toHaveBeenCalledWith(
      10,
      expect.objectContaining({
        athlete: 4,
        competition: 1,
        category: 2,
        approved: false,
        public: true,
        result: '95',
        decimals: 1,
        position: 2,
        position_pre: 3,
        info: 'Final',
        partial: [
          {
            type: 7,
            order: 1,
            value: '10.5',
            decimals: 1,
            code: 'X',
            time: '1:02',
            text: null,
          },
        ],
      }),
    )
    expect(mocks.updateResult.mock.calls[0]?.[1]).not.toHaveProperty('dry_run')
    expect(mocks.routerPush).toHaveBeenCalledWith({
      name: 'competition-details',
      params: { id: 1 },
    })
  })

  it('shows only partial fields supported by the selected result type', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    const wrapper = mountPage()
    await flushPromises()

    const hasField = (label: string) =>
      wrapper.findAllComponents({ name: 'QInput' }).some((input) => input.props('label') === label)
    const typeSelect = wrapper
      .findAllComponents({ name: 'QSelect' })
      .find((select) => select.props('label') === 'result_edit.partial_type')
    const selectType = async (typeId: number) => {
      await typeSelect?.vm.$emit('update:modelValue', typeId)
      await flushPromises()
    }

    expect(wrapper.find('.partial-fields').exists()).toBe(true)
    expect(hasField('result_edit.partial_value')).toBe(true)
    expect(hasField('result_edit.partial_decimals')).toBe(true)
    expect(hasField('result_edit.partial_time')).toBe(true)
    expect(hasField('result_edit.partial_text')).toBe(false)

    await selectType(10)
    expect(hasField('result_edit.partial_value')).toBe(true)
    expect(hasField('result_edit.partial_decimals')).toBe(true)
    expect(hasField('result_edit.partial_time')).toBe(false)
    expect(hasField('result_edit.partial_text')).toBe(false)

    await selectType(8)
    expect(hasField('result_edit.partial_value')).toBe(false)
    expect(hasField('result_edit.partial_decimals')).toBe(false)
    expect(hasField('result_edit.partial_time')).toBe(true)
    expect(hasField('result_edit.partial_text')).toBe(false)

    await selectType(9)
    expect(hasField('result_edit.partial_value')).toBe(false)
    expect(hasField('result_edit.partial_decimals')).toBe(false)
    expect(hasField('result_edit.partial_time')).toBe(false)
    expect(hasField('result_edit.partial_text')).toBe(true)

    const textInput = wrapper
      .findAllComponents({ name: 'QInput' })
      .find((input) => input.props('label') === 'result_edit.partial_text')
    await textInput?.vm.$emit('update:modelValue', 'Clean')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(mocks.updateResult.mock.calls[0]?.[1].partial?.[0]?.text).toBe('Clean')
  })

  it('validates malformed values without sending an update', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    const wrapper = mountPage()
    await flushPromises()
    const resultInput = wrapper
      .findAllComponents({ name: 'QInput' })
      .find((input) => input.props('label') === 'result_edit.result')
    await resultInput?.vm.$emit('update:modelValue', 'not-a-number')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('result_edit.invalid_value')
    expect(mocks.updateResult).not.toHaveBeenCalled()
  })

  it('reports server validation errors and leaves the form available for correction', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.updateResult.mockRejectedValueOnce({
      isAxiosError: true,
      response: { data: { result: ['Rejected result'] } },
    })
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('Rejected result')
    expect(wrapper.find('form').exists()).toBe(true)
  })

  it('requires confirmation before deleting a result', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    const wrapper = mountPage()
    await flushPromises()
    await wrapper
      .findAllComponents({ name: 'QBtn' })
      .find((button) => button.props('label') === 'result_edit.delete')
      ?.trigger('click')
    expect(mocks.deleteResult).not.toHaveBeenCalled()
    await wrapper
      .findAllComponents({ name: 'QBtn' })
      .find((button) => button.props('label') === 'result_edit.delete_confirm_action')
      ?.trigger('click')
    await flushPromises()
    expect(mocks.deleteResult).toHaveBeenCalledWith(10)
    expect(mocks.routerPush).toHaveBeenCalledWith({
      name: 'competition-details',
      params: { id: 1 },
    })
  })

  it('reports delete errors and closes the confirmation dialog', async () => {
    setMockUser(authenticatedUser)
    setMockEditMode(true)
    mocks.deleteResult.mockRejectedValueOnce(new Error('offline'))
    const wrapper = mountPage()
    await flushPromises()
    await wrapper
      .findAllComponents({ name: 'QBtn' })
      .find((button) => button.props('label') === 'result_edit.delete')
      ?.trigger('click')
    await wrapper
      .findAllComponents({ name: 'QBtn' })
      .find((button) => button.props('label') === 'result_edit.delete_confirm_action')
      ?.trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('result_edit.delete_error')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
  })

  it('shows a retryable load error when the result cannot be fetched', async () => {
    mocks.getResult.mockRejectedValueOnce(new Error('offline'))
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('result_edit.load_error')
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(mocks.getResult).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('result_edit.permission_denied')
  })

  it('rejects invalid result identifiers before fetching data', async () => {
    route.params = { id: '0' }
    const wrapper = mountPage()
    await flushPromises()
    expect(mocks.getResult).not.toHaveBeenCalled()
    expect(wrapper.get('[role="alert"]').text()).toContain('result_edit.load_error')
  })
})
