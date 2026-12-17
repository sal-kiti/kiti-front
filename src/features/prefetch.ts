import type { Router } from 'vue-router'
import type { FeatureContribution, FeatureRoute } from '@/features/registry'

type IdleScheduler = (callback: () => void) => void

const requestIdle: IdleScheduler = (callback) => {
  if (typeof globalThis.requestIdleCallback === 'function') {
    globalThis.requestIdleCallback(callback, { timeout: 5000 })
  } else {
    setTimeout(callback, 1)
  }
}

/** Whether the browser asks to reduce data use (Network Information API, where supported). */
export function prefersReducedData(nav: Navigator = navigator): boolean {
  const connection = (nav as Navigator & { connection?: { saveData?: boolean } }).connection
  return connection?.saveData === true
}

/** Resolves once the first route has rendered and the browser is idle. */
export async function whenPageRendered(router: Router, idle = requestIdle): Promise<void> {
  await router.isReady()
  await new Promise<void>((resolve) => idle(resolve))
}

/** Pages of the enabled features that the user may open; protected pages only when signed in. */
export function prefetchableFeatureRoutes(
  features: readonly FeatureContribution[],
  isAuthenticated: boolean,
): FeatureRoute[] {
  return features
    .flatMap((feature) => feature.routes)
    .filter((route) => isAuthenticated || route.meta.requiresAuth !== true)
}

export type PageLoader = FeatureRoute['component']

/** Downloads pages in advance; a failure is left for navigation to report. */
export async function prefetchPages(pages: readonly PageLoader[]): Promise<void> {
  await Promise.allSettled(pages.map((load) => load()))
}
