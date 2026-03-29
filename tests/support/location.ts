import { vi } from 'vitest'

type MockLocationOptions = {
  origin?: string
}

const originalLocation = window.location

export function createLocationReplaceSpy() {
  return vi.fn()
}

export function mockWindowLocationReplace(
  replace: ReturnType<typeof createLocationReplaceSpy>,
  options: MockLocationOptions = {},
) {
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: {
      ...originalLocation,
      ...(options.origin ? { origin: options.origin } : {}),
      replace,
    },
  })
}

export function restoreWindowLocation() {
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: originalLocation,
  })
}
