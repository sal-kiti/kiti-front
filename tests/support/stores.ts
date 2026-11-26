import { vi } from 'vitest'
import { ref } from 'vue'
import type { components } from '@/services/kiti/schema'
import { authenticatedUser } from '../fixtures/users'

type CurrentUser = components['schemas']['CurrentUser']
type MaybeCurrentUser = CurrentUser | null

export const mockUser = ref<MaybeCurrentUser>({ ...authenticatedUser })
export const mockEditMode = ref(false)

export function resetStoreMock() {
  mockUser.value = { ...authenticatedUser }
  mockEditMode.value = false
}

export function setMockUser(user: MaybeCurrentUser) {
  mockUser.value = user
}

export function setMockEditMode(editMode: boolean) {
  mockEditMode.value = editMode
}

export const mockAppStore = {
  get user() {
    return mockUser.value
  },
  get editMode() {
    return mockEditMode.value
  },
}

vi.mock('../../src/stores/app', () => ({
  useAppStore: () => mockAppStore,
}))
