import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { authenticatedUser, unauthenticatedUser } from '../fixtures/users'

const { getCurrentUser } = vi.hoisted(() => ({ getCurrentUser: vi.fn() }))
vi.mock('@/services/kiti/users', () => ({ getCurrentUser }))

import { useAppStore } from '@/stores/app'

describe('current user loading', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    getCurrentUser.mockReset()
  })

  it.each([authenticatedUser, unauthenticatedUser])(
    'sets ready on a successful response',
    async (user) => {
      getCurrentUser.mockResolvedValue(user)
      const store = useAppStore()
      await store.loadUserInfo()
      expect(store.userStatus).toBe('ready')
      expect(store.user).toEqual(user)
    },
  )

  it('reports failure and clears stale permissions, then permits a successful retry', async () => {
    const error = new Error('network failure')
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    getCurrentUser.mockRejectedValueOnce(error).mockResolvedValueOnce(authenticatedUser)
    const store = useAppStore()
    store.setUserInfo(authenticatedUser)

    await store.loadUserInfo()
    expect(store.userStatus).toBe('error')
    expect(store.user.is_authenticated).toBe(false)
    expect(log).toHaveBeenCalledWith('Failed to load current user:', error)

    await store.loadUserInfo()
    expect(store.userStatus).toBe('ready')
    expect(store.user).toEqual(authenticatedUser)
    log.mockRestore()
  })

  it('keeps ready state during a refresh and ignores an earlier response', async () => {
    let resolve!: (value: typeof authenticatedUser) => void
    getCurrentUser.mockResolvedValueOnce(authenticatedUser)
    const store = useAppStore()
    await store.loadUserInfo()
    getCurrentUser.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done
      }),
    )
    const oldRequest = store.loadUserInfo(true)
    expect(store.userStatus).toBe('ready')
    getCurrentUser.mockResolvedValueOnce(unauthenticatedUser)
    await store.loadUserInfo(true)
    resolve(authenticatedUser)
    await oldRequest
    expect(store.user).toEqual(unauthenticatedUser)
    expect(store.userStatus).toBe('ready')
  })

  it('settles after the latest lookup, including one started while waiting', async () => {
    let resolveFirst!: (value: typeof authenticatedUser) => void
    let resolveSecond!: (value: typeof unauthenticatedUser) => void
    getCurrentUser
      .mockReturnValueOnce(new Promise((resolve) => (resolveFirst = resolve)))
      .mockReturnValueOnce(new Promise((resolve) => (resolveSecond = resolve)))
    const store = useAppStore()
    void store.loadUserInfo()
    let settled = false
    const waiting = store.whenUserSettled().then(() => (settled = true))

    void store.loadUserInfo()
    resolveFirst(authenticatedUser)
    await Promise.resolve()
    expect(settled).toBe(false)
    resolveSecond(unauthenticatedUser)
    await waiting
    expect(store.userStatus).toBe('ready')
    expect(store.user).toEqual(unauthenticatedUser)
  })
})
