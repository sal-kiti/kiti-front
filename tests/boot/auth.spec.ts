import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { authenticatedUser, staffUser, unauthenticatedUser } from '../fixtures/users'

const { getCurrentUser } = vi.hoisted(() => ({ getCurrentUser: vi.fn() }))
vi.mock('@/services/kiti/users', () => ({ getCurrentUser }))
vi.mock('@/boot/i18n', () => ({ i18n: { global: { locale: { value: 'en' } } } }))

import authBoot, { installAuthGuard, installUserLanguageRefresh } from '@/boot/auth'
import { useAppStore } from '@/stores/app'
import routes from '@/router/routes'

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

  it.each([
    ['anonymous', unauthenticatedUser, '/login'],
    ['authenticated non-staff', authenticatedUser, '/statistics/malja'],
    ['staff', staffUser, '/statistics/malja'],
  ])('handles the actual Pohjolan malja route for %s users', async (_role, user, destination) => {
    getCurrentUser.mockResolvedValue(user)
    const app = useAppStore()
    await app.loadUserInfo()
    const router = createRouter({ history: createMemoryHistory('/new/'), routes })
    installAuthGuard(router, app)

    await router.push('/statistics/malja?year=2022')
    expect(router.currentRoute.value.path).toBe(destination)
    if (!user.is_authenticated) {
      expect(router.currentRoute.value.query.next).toBe('/new/statistics/malja?year=2022')
    } else {
      expect(router.currentRoute.value.query.year).toBe('2022')
    }
  })

  it('lets a protected navigation wait for a pending user lookup', async () => {
    let resolveUser!: (user: typeof authenticatedUser) => void
    getCurrentUser.mockReturnValue(new Promise((resolve) => (resolveUser = resolve)))
    const app = useAppStore()
    void app.loadUserInfo()
    const router = createTestRouter()
    installAuthGuard(router, app)

    await router.push('/')
    const navigation = router.push('/private')
    await Promise.resolve()
    expect(router.currentRoute.value.path).toBe('/')
    resolveUser(authenticatedUser)
    await navigation
    expect(router.currentRoute.value.path).toBe('/private')
  })

  it('starts the user lookup at boot without delaying public pages', async () => {
    getCurrentUser.mockReturnValue(new Promise(() => {}))
    const router = createTestRouter()

    const boot = authBoot({ router } as unknown as Parameters<typeof authBoot>[0])
    expect(boot).toBeUndefined()
    expect(getCurrentUser).toHaveBeenCalledOnce()
    await router.push('/')
    expect(router.currentRoute.value.path).toBe('/')
  })
})
