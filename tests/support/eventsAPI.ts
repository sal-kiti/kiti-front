import { vi } from 'vitest'
import { fakeEvent } from '../fixtures/events'

export const mockGetEvent = vi.fn()
export const mockPatchEvent = vi.fn()

export function resetEventsAPIMock() {
  mockGetEvent.mockReset()
  mockPatchEvent.mockReset()
  mockGetEvent.mockResolvedValue({ data: fakeEvent })
  mockPatchEvent.mockResolvedValue({ data: fakeEvent })
}

vi.mock('../../src/services/kiti/events', () => ({
  default: {
    getEvent: mockGetEvent,
    patchEvent: mockPatchEvent,
  },
}))
