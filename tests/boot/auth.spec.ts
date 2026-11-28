import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { authenticatedUser, unauthenticatedUser } from '../fixtures/users'

const { getCurrentUser } = vi.hoisted(() => ({ getCurrentUser: vi.fn() }))
vi.mock('@/services/kiti/users', () => ({ getCurrentUser }))
vi.mock('@/boot/i18n', () => ({ i18n: { global: { locale: { value: 'en' } } } }))

import { installAuthGuard, installUserLanguageRefresh } from '@/boot/auth'
import { useAppStore } from '@/stores/app'

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory('/new/'),
    routes: [
      { path: '/', component: {} },
      { path: '/login', component: {} },
      { path: '/private', component: {}, meta: { requiresAuth: true } },
    ],
  })
}

describe('authentication guard', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    getCurrentUser.mockReset()
  })

  it('reloads the user on language changes without dropping ready state while loading', async () => {
    getCurrentUser.mockResolvedValue(authenticatedUser)
    const app = useAppStore()
    await app.loadUserInfo()
    const locale = ref('en')
    const stop = installUserLanguageRefresh(locale, app)
    locale.value = 'fi'
    expect(getCurrentUser).toHaveBeenCalledTimes(2)
    expect(app.userStatus).toBe('ready')
    await vi.waitFor(() => expect(app.user).toEqual(authenticatedUser))
    stop()
  })

  it('redirects an anonymous user to login with a base-aware return path', async () => {
    getCurrentUser.mockResolvedValue(unauthenticatedUser)
    const app = useAppStore()
    await app.loadUserInfo()
    const router = createTestRouter()
    installAuthGuard(router, app)

    await router.push('/private?tab=results')
    expect(router.currentRoute.value.path).toBe('/login')
    expect(router.currentRoute.value.query.next).toBe('/new/private?tab=results')
  })

  it('allows an authenticated user to access a protected route', async () => {
    getCurrentUser.mockResolvedValue(authenticatedUser)
    const app = useAppStore()
    await app.loadUserInfo()
    const router = createTestRouter()
    installAuthGuard(router, app)

    await router.push('/private')
    expect(router.currentRoute.value.path).toBe('/private')
  })

  it('blocks protected navigation without redirecting when loading the user fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    getCurrentUser.mockRejectedValue(new Error('network failure'))
    const app = useAppStore()
    await app.loadUserInfo()
    const router = createTestRouter()
    installAuthGuard(router, app)

    await router.push('/')
    await router.push('/private')
    expect(router.currentRoute.value.path).toBe('/')
    log.mockRestore()
  })
})
