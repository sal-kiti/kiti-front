import { vi } from 'vitest'

export type MockRoute = {
  params: Record<string, unknown>
  query: Record<string, unknown>
}

export function createMockRoute(initial: Partial<MockRoute> = {}): MockRoute {
  return {
    params: initial.params ?? {},
    query: initial.query ?? {},
  }
}

export function resetMockRoute(route: MockRoute) {
  route.params = {}
  route.query = {}
}

export function createMockBack() {
  return vi.fn()
}
