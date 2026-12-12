import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DivariCompetitionCreate from '@/pages/DivariCompetitionCreate.vue'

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

describe('DivariCompetitionCreate', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getManagedOrganizations.mockResolvedValue([{ id: 1, name: 'Test club' }])
  })

  it('loads managed organizations', async () => {
    mocks.createDivariCompetition.mockResolvedValue({ id: 9 })
    const wrapper = mount(DivariCompetitionCreate)
    await flushPromises()

    expect(mocks.getManagedOrganizations).toHaveBeenCalled()
    expect(wrapper.text()).not.toContain('Test club')
  })
})
