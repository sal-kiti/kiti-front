import { defineBoot } from '#q-app'
import { useAppStore } from '@/stores/app'
import { getActiveOrganizationProfile } from '@/organization/active'
import {
  prefersReducedData,
  prefetchableFeatureRoutes,
  prefetchRouteComponents,
  whenPageRendered,
} from '@/features/prefetch'

/** Downloads the enabled features' pages after the first page has rendered. */
export async function prefetchFeatures(
  router: Parameters<typeof whenPageRendered>[0],
  app: ReturnType<typeof useAppStore>,
): Promise<void> {
  if (prefersReducedData()) return
  await whenPageRendered(router)
  await app.whenUserSettled()
  const { features } = getActiveOrganizationProfile()
  await prefetchRouteComponents(
    prefetchableFeatureRoutes(features, app.user.is_authenticated === true),
  )
}

export default defineBoot(({ router }) => {
  void prefetchFeatures(router, useAppStore())
})
