import { describe, it, expect, beforeEach } from 'vitest'
import {
  fakeEvent,
  fakeEventWithoutNotes,
  fakeUnapprovedEvent,
  fakeUnpublishedEvent,
  fakeUnlockedEvent,
} from '../fixtures/events'
import { mountWithDefaults } from '../support/mount'
import { resetStoreMock, setMockEditMode } from '../support/stores'

import EventInformationManagement from '../../src/components/EventInformationManagement.vue'

function mountComponent(event = fakeEvent) {
  return mountWithDefaults(EventInformationManagement, {
    props: { event: { locked: false, ...event }, canUpdate: true, saving: false },
  })
}

describe('EventInformationManagement.vue', () => {
  beforeEach(() => {
    resetStoreMock()
    setMockEditMode(true)
  })

  it('shows fallback text when notes are missing', () => {
    const wrapper = mountComponent(fakeEventWithoutNotes)
    expect(wrapper.text()).toContain('no_notes')
  })

  it('hides edit controls when edit mode is disabled', () => {
    setMockEditMode(false)
    const wrapper = mountComponent()
    expect(wrapper.text()).toContain('approved')
    expect(wrapper.findAllComponents({ name: 'QToggle' })).toHaveLength(0)
  })

  it('shows read-only statuses when update permission is absent', () => {
    const wrapper = mountWithDefaults(EventInformationManagement, {
      props: { event: { ...fakeEvent, locked: true }, canUpdate: false, saving: false },
    })
    expect(wrapper.findAll('[role="switch"]')).toHaveLength(0)
    expect(wrapper.text()).toContain('locked')
    expect(wrapper.text()).toContain('yes')
  })

  it('does not present omitted sensitive fields as negative values', () => {
    const { notes: _notes, ...event } = fakeEvent
    const wrapper = mountWithDefaults(EventInformationManagement, {
      props: { event, canUpdate: true, saving: false },
    })
    expect(wrapper.text()).not.toContain('notes')
    expect(wrapper.text()).not.toContain('safety_plan')
    expect(wrapper.text()).not.toContain('locked')
  })

  it('disables controls while saving', () => {
    const wrapper = mountWithDefaults(EventInformationManagement, {
      props: { event: { ...fakeEvent, locked: false }, canUpdate: true, saving: true },
    })
    expect(wrapper.findAllComponents({ name: 'QToggle' }).every((c) => c.props('disable'))).toBe(
      true,
    )
    expect(wrapper.findAllComponents({ name: 'QCheckbox' }).every((c) => c.props('disable'))).toBe(
      true,
    )
  })

  it('renders real Quasar edit controls when edit mode is enabled', () => {
    const wrapper = mountComponent()

    expect(wrapper.findAllComponents({ name: 'QToggle' })).toHaveLength(3)
    expect(wrapper.findAllComponents({ name: 'QCheckbox' })).toHaveLength(3)
    expect(
      wrapper.findAll('[role="switch"]').map((toggle) => toggle.attributes('aria-label')),
    ).toEqual(['approved', 'published', 'locked'])
    expect(
      wrapper.findAll('[role="checkbox"]').map((checkbox) => checkbox.attributes('aria-label')),
    ).toEqual([
      'approved: include_competitions',
      'published: include_competitions',
      'locked: include_competitions',
    ])
  })

  it.each([
    [true, 'yes'],
    [false, 'no'],
  ])('provides textual safety-plan status when it is %s', (safetyPlan, expected) => {
    const wrapper = mountComponent({ ...fakeEvent, safety_plan: safetyPlan })
    expect(wrapper.text()).toContain(expected)
  })

  it('updates each setting with its own include-competitions option through the UI', async () => {
    const wrapper = mountComponent({
      ...fakeEvent,
      approved: false,
      public: false,
      locked: false,
    })

    for (const checkbox of wrapper.findAll('[role="checkbox"]')) {
      await checkbox.trigger('click')
    }
    for (const toggle of wrapper.findAll('[role="switch"]')) {
      await toggle.trigger('click')
    }

    expect(wrapper.emitted('update:event')).toEqual([
      [{ id: fakeEvent.id, approved: true, include_competitions: true }],
      [{ id: fakeEvent.id, public: true, include_competitions: true }],
      [{ id: fakeEvent.id, locked: true, include_competitions: true }],
    ])
  })

  it('emits an updated event when approved is toggled', async () => {
    const wrapper = mountComponent(fakeUnapprovedEvent)

    ;(wrapper.vm as unknown as { approveModel: boolean }).approveModel = true
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('update:event')).toEqual([
      [
        expect.objectContaining({
          id: fakeEvent.id,
          approved: true,
          include_competitions: false,
        }),
      ],
    ])
  })

  it('emits a published update when the publish toggle changes', async () => {
    const wrapper = mountComponent(fakeUnpublishedEvent)

    ;(wrapper.vm as unknown as { publishModel: boolean }).publishModel = true
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('update:event')?.[0]).toEqual([
      expect.objectContaining({
        id: fakeEvent.id,
        public: true,
        include_competitions: false,
      }),
    ])
  })

  it('emits a locked update when the lock toggle changes', async () => {
    const wrapper = mountComponent(fakeUnlockedEvent)

    ;(wrapper.vm as unknown as { lockModel: boolean }).lockModel = true
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('update:event')?.[0]).toEqual([
      expect.objectContaining({
        id: fakeEvent.id,
        locked: true,
        include_competitions: false,
      }),
    ])
  })
})
