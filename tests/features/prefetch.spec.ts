import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Router } from 'vue-router'
import {
  prefersReducedData,
  prefetchableFeatureRoutes,
  prefetchPages,
  whenPageRendered,
} from '@/features/prefetch'
import { authenticatedUser, unauthenticatedUser } from '../fixtures/users'
import { buildFeature, buildFeatureRoute, lazyPage } from '../fixtures/features'

const m = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  features: [] as unknown[],
  menuPage: vi.fn(() => Promise.resolve({ default: {} })),
}))
vi.mock('@/services/kiti/users', () => ({ getCurrentUser: m.getCurrentUser }))
vi.mock('@/router/routes', () => ({ menuPages: { events: m.menuPage } }))
vi.mock('@/organization/active', () => ({
  getActiveOrganizationProfile: () => ({ features: m.features }),
}))

import prefetchBoot, { prefetchPagesAfterRender } from '@/boot/prefetch'
import { useAppStore } from '@/stores/app'

const publicPage = buildFeatureRoute({ name: 'public', component: lazyPage() })
const protectedPage = buildFeatureRoute({
  name: 'protected',
  component: lazyPage(),
  meta: { requiresAuth: true },
})
const feature = buildFeature({ routes: [publicPage, protectedPage] })

function readyRouter() {
  return { isReady: vi.fn(() => Promise.resolve()) } as unknown as Router
}

function setSaveData(saveData: boolean | undefined) {
  Object.defineProperty(navigator, 'connection', {
    configurable: true,
    value: saveData === undefined ? undefined : { saveData },
  })
}

describe('page prefetching', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    m.features = [feature]
    setSaveData(undefined)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    setSaveData(undefined)
  })

  it('offers protected pages only to signed-in users', () => {
    expect(prefetchableFeatureRoutes([feature], false)).toEqual([publicPage])
    expect(prefetchableFeatureRoutes([feature], true)).toEqual([publicPage, protectedPage])
  })

  it('loads every page and tolerates a failed download', async () => {
    const failing = vi.fn(() => Promise.reject(new Error('offline')))

    await expect(prefetchPages([publicPage.component, failing])).resolves.toBeUndefined()
    expect(publicPage.component).toHaveBeenCalledOnce()
    expect(failing).toHaveBeenCalledOnce()
  })

  it('waits for the first route and an idle period', async () => {
    const router = readyRouter()
    let runIdle!: () => void
    let rendered = false
    const waiting = whenPageRendered(router, (callback) => (runIdle = callback)).then(
      () => (rendered = true),
    )

    await Promise.resolve()
    expect(router.isReady).toHaveBeenCalledOnce()
    expect(rendered).toBe(false)
    runIdle()
    await waiting
    expect(rendered).toBe(true)
  })

  it.each([
    ['requestIdleCallback', true],
    ['a timer', false],
  ])('schedules idle work with %s', async (_name, hasIdleCallback) => {
    const requestIdleCallback = vi.fn((callback: () => void) => callback())
    vi.stubGlobal('requestIdleCallback', hasIdleCallback ? requestIdleCallback : undefined)

    await whenPageRendered(readyRouter())
    expect(requestIdleCallback).toHaveBeenCalledTimes(hasIdleCallback ? 1 : 0)
  })

  it('reads the browser data saving preference', () => {
    expect(prefersReducedData()).toBe(false)
    setSaveData(true)
    expect(prefersReducedData()).toBe(true)
  })

  it.each([
    ['anonymous', unauthenticatedUser, 0],
    ['signed-in', authenticatedUser, 1],
  ])('prefetches the pages an %s user may open after rendering', async (_role, user, calls) => {
    m.getCurrentUser.mockResolvedValue(user)
    const app = useAppStore()
    void app.loadUserInfo()

    await prefetchPagesAfterRender(readyRouter(), app)
    expect(m.menuPage).toHaveBeenCalledOnce()
    expect(publicPage.component).toHaveBeenCalledOnce()
    expect(protectedPage.component).toHaveBeenCalledTimes(calls)
  })

  it('downloads nothing when the browser asks to save data', async () => {
    setSaveData(true)
    const router = readyRouter()

    await prefetchPagesAfterRender(router, useAppStore())
    expect(router.isReady).not.toHaveBeenCalled()
    expect(m.menuPage).not.toHaveBeenCalled()
    expect(publicPage.component).not.toHaveBeenCalled()
  })

  it('starts prefetching from the boot file', async () => {
    m.getCurrentUser.mockResolvedValue(unauthenticatedUser)
    void useAppStore().loadUserInfo()

    prefetchBoot({ router: readyRouter() } as unknown as Parameters<typeof prefetchBoot>[0])
    await vi.waitFor(() => expect(publicPage.component).toHaveBeenCalledOnce())
  })
})
