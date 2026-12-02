import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountWithDefaults } from '../support/mount'

const m = vi.hoisted(() => ({
  app: { userStatus: 'ready', editMode: true, user: { is_authenticated: true } },
  getPeliasCompetitions: vi.fn(),
  getPeliasDivisions: vi.fn(),
  getPeliasDiscipline: vi.fn(),
  getPeliasScores: vi.fn(),
  getCompetitionLevels: vi.fn(),
  getCompetitionTypes: vi.fn(),
  getAllReferenceItems: vi.fn(),
  createEvent: vi.fn(),
  createCompetition: vi.fn(),
}))
vi.mock('@/stores/app', () => ({ useAppStore: () => m.app }))
vi.mock('@/services/pelias', () => ({
  getPeliasCompetitions: m.getPeliasCompetitions,
  getPeliasDivisions: m.getPeliasDivisions,
  getPeliasDiscipline: m.getPeliasDiscipline,
  getPeliasScores: m.getPeliasScores,
}))
vi.mock('@/services/kiti/competitions', () => ({
  getCompetitionLevels: m.getCompetitionLevels,
  getCompetitionTypes: m.getCompetitionTypes,
  getAllReferenceItems: m.getAllReferenceItems,
  createCompetition: m.createCompetition,
}))
vi.mock('@/services/kiti/events', () => ({ default: { createEvent: m.createEvent } }))
vi.mock('@/pages/ResultImport.vue', () => ({
  default: {
    props: ['competitionId', 'sourceRows', 'sourceDryRun'],
    template:
      '<div class="importer">{{ competitionId }} {{ sourceRows.length }} {{ sourceDryRun }}</div>',
  },
}))
import PeliasImport from '@/pages/PeliasImport.vue'

const event = {
  id: 8,
  date_start: '2025-01-02',
  date_end: '2025-01-02',
  location: 'Helsinki',
  name: 'Match',
  organization: 3,
  permissions: { update: true },
}
const score = {
  category_name: 'Lady',
  member_firstname: 'Ada',
  member_lastname: 'Example',
  member_sportti_id: 123,
  percentage: '90',
  rank: 1,
  region: 'FIN',
  club_shortname: 'ABC',
}
async function selectDivision(wrapper: ReturnType<typeof mountWithDefaults>) {
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  await wrapper.get('#pelias-competition').setValue('1')
  await flushPromises()
  await wrapper.get('#pelias-division').setValue('4')
  await wrapper.get('#pelias-level').setValue('5')
}

enableAutoUnmount(afterEach)
describe('PeliasImport', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    m.app.userStatus = 'ready'
    m.app.editMode = true
    m.app.user.is_authenticated = true
    m.getPeliasCompetitions.mockResolvedValue([
      {
        id: 1,
        name: 'Match',
        location: 'Helsinki',
        enddate: '2025-01-02',
        club_shortname: 'ABC',
        discipline_id: 2,
      },
    ])
    m.getPeliasDivisions.mockResolvedValue([{ id: 4, name: 'Open' }])
    m.getPeliasDiscipline.mockResolvedValue({ id: 2, name: 'IPSC' })
    m.getCompetitionLevels.mockResolvedValue([{ id: 5, name: 'National' }])
    m.getCompetitionTypes.mockResolvedValue([{ id: 6, name: 'IPSC Open', layout: 2 }])
    m.getPeliasScores.mockResolvedValue([score])
    m.getAllReferenceItems.mockImplementation(async (endpoint: string) =>
      endpoint === 'events/'
        ? [event]
        : endpoint === 'competitions/'
          ? [{ id: 9, level: 5 }]
          : [{ id: 3 }],
    )
  })

  it('requires authentication and edit mode', async () => {
    m.app.editMode = false
    const wrapper = mountWithDefaults(PeliasImport)
    expect(wrapper.text()).toContain('pelias.permission_denied')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('defaults to level 8 when available, while allowing a different level', async () => {
    m.getCompetitionLevels.mockResolvedValue([
      { id: 8, name: 'Default level' },
      { id: 5, name: 'National' },
    ])
    const wrapper = mountWithDefaults(PeliasImport)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    await wrapper.get('#pelias-competition').setValue('1')
    await flushPromises()
    expect((wrapper.get('#pelias-level').element as HTMLSelectElement).value).toBe('8')
    await wrapper.get('#pelias-level').setValue('5')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    await wrapper.get('#pelias-competition').setValue('1')
    await flushPromises()
    expect((wrapper.get('#pelias-level').element as HTMLSelectElement).value).toBe('5')
  })

  it('requires a level selection if level 8 is absent or historical', async () => {
    m.getCompetitionLevels.mockResolvedValue([
      { id: 8, name: 'Old default', historical: true },
      { id: 5, name: 'National' },
    ])
    const wrapper = mountWithDefaults(PeliasImport)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    await wrapper.get('#pelias-competition').setValue('1')
    await flushPromises()
    await wrapper.get('#pelias-division').setValue('4')
    expect(wrapper.get('#pelias-level option:checked').text()).toBe('pelias.select')
    expect(
      wrapper
        .findAll('button')
        .find((b) => b.text() === 'pelias.prepare')!
        .attributes('disabled'),
    ).toBeDefined()
  })

  it('reuses an existing event and competition, passing rows to the result importer', async () => {
    const wrapper = mountWithDefaults(PeliasImport)
    await selectDivision(wrapper)
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'pelias.prepare')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.get('.importer').text()).toBe('9 1 true')
    expect(m.createEvent).not.toHaveBeenCalled()
    expect(m.createCompetition).not.toHaveBeenCalled()
  })

  it('creates missing event and competition with the selected level', async () => {
    m.getAllReferenceItems.mockImplementation(async (endpoint: string) =>
      endpoint === 'organizations/' ? [{ id: 3 }] : [],
    )
    m.createEvent.mockResolvedValue({ data: event })
    m.createCompetition.mockResolvedValue({ id: 10 })
    const wrapper = mountWithDefaults(PeliasImport)
    await selectDivision(wrapper)
    await wrapper.findComponent({ name: 'QCheckbox' }).vm.$emit('update:modelValue', false)
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'pelias.prepare')!
      .trigger('click')
    await flushPromises()
    expect(m.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({ organization: 3, toc_agreement: true }),
    )
    expect(m.createCompetition).toHaveBeenCalledWith(
      expect.objectContaining({ event: 8, level: 5, type: 6, layout: 2 }),
    )
    expect(wrapper.get('.importer').text()).toBe('10 1 false')
  })

  it('does not create events or competitions during preview', async () => {
    m.getAllReferenceItems.mockResolvedValue([])
    const wrapper = mountWithDefaults(PeliasImport)
    await selectDivision(wrapper)
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'pelias.prepare')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('pelias.preview_requires_existing')
    expect(m.createEvent).not.toHaveBeenCalled()
    expect(m.createCompetition).not.toHaveBeenCalled()
  })

  it('does not preview without an existing competition or with a different level', async () => {
    m.getAllReferenceItems.mockImplementation(async (endpoint: string) =>
      endpoint === 'events/' ? [event] : [],
    )
    const wrapper = mountWithDefaults(PeliasImport)
    await selectDivision(wrapper)
    const prepare = wrapper.findAll('button').find((b) => b.text() === 'pelias.prepare')!
    await prepare.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('pelias.preview_requires_existing')
    m.getAllReferenceItems.mockImplementation(async (endpoint: string) =>
      endpoint === 'events/' ? [event] : [{ id: 9, level: 99 }],
    )
    await prepare.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('pelias.level_mismatch')
    expect(m.createCompetition).not.toHaveBeenCalled()
  })

  it('reports empty scores and does not create an event', async () => {
    m.getPeliasScores.mockResolvedValue([])
    const wrapper = mountWithDefaults(PeliasImport)
    await selectDivision(wrapper)
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'pelias.prepare')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('pelias.no_scores')
    expect(m.createEvent).not.toHaveBeenCalled()
  })

  it('stops without writes if multiple events or competition types match', async () => {
    m.getAllReferenceItems.mockResolvedValue([event, event])
    const wrapper = mountWithDefaults(PeliasImport)
    await selectDivision(wrapper)
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'pelias.prepare')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('pelias.event_ambiguous')
    expect(m.createEvent).not.toHaveBeenCalled()
    m.getCompetitionTypes.mockResolvedValue([
      { id: 6, name: 'IPSC Open' },
      { id: 7, name: 'IPSC Open' },
    ])
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'pelias.prepare')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('pelias.type_ambiguous')
    expect(m.createCompetition).not.toHaveBeenCalled()
  })

  it('surfaces source errors and denied event permissions', async () => {
    m.getPeliasCompetitions.mockRejectedValueOnce(new Error('offline'))
    const wrapper = mountWithDefaults(PeliasImport)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('pelias.load_error')
    m.getAllReferenceItems.mockResolvedValue([{ ...event, permissions: { update: false } }])
    await selectDivision(wrapper)
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'pelias.prepare')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('pelias.permission_denied')
    expect(m.createCompetition).not.toHaveBeenCalled()
  })
})
