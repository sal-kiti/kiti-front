import { vi } from 'vitest'
import { ref } from 'vue'
import type { CurrentUser } from '@/services/kiti/users'
import { authenticatedUser } from '../fixtures/users'

type MaybeCurrentUser = CurrentUser | null

export const mockUser = ref<MaybeCurrentUser>({ ...authenticatedUser })
export const mockEditMode = ref(false)
export const mockUserStatus = ref<'ready' | 'loading' | 'error'>('ready')

export function resetStoreMock() {
  mockUser.value = { ...authenticatedUser }
  mockEditMode.value = false
  mockUserStatus.value = 'ready'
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
  get userStatus() {
    return mockUserStatus.value
  },
}

vi.mock('../../src/stores/app', () => ({
  useAppStore: () => mockAppStore,
}))
