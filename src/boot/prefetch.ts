import { defineBoot } from '#q-app'
import { useAppStore } from '@/stores/app'
import { menuPages } from '@/router/routes'
import { getActiveOrganizationProfile } from '@/organization/active'
import {
  prefersReducedData,
  prefetchableFeatureRoutes,
  prefetchPages,
  whenPageRendered,
} from '@/features/prefetch'

/**
 * Downloads the main menu's pages and the enabled features' pages that the user may open, after
 * the first page has rendered.
 */
export async function prefetchPagesAfterRender(
  router: Parameters<typeof whenPageRendered>[0],
  app: ReturnType<typeof useAppStore>,
): Promise<void> {
  if (prefersReducedData()) return
  await whenPageRendered(router)
  await app.whenUserSettled()
  const { features } = getActiveOrganizationProfile()
  const featureRoutes = prefetchableFeatureRoutes(features, app.user.is_authenticated === true)
  await prefetchPages([
    ...Object.values(menuPages),
    ...featureRoutes.map((route) => route.component),
  ])
}

export default defineBoot(({ router }) => {
  void prefetchPagesAfterRender(router, useAppStore())
})
