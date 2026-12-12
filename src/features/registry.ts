import type { RouteRecordRaw } from 'vue-router'
import type { OrganizationProfile } from '@/organization/profile'
import { pohjolanMaljaFeature } from '@/features/pohjolanMalja'
import { divariFeature } from '@/features/divari'
import { sjalRankingFeature } from '@/features/sjalRanking'

export type StatisticsFeatureLink = Readonly<{
  routeName: string
  titleKey: string
  visibility: 'staff' | 'public'
}>

export type NavigationFeatureLink = Readonly<{
  routeName: string
  titleKey: string
  visibility: 'public'
}>

export type FeatureContribution = Readonly<{
  id: string
  routes: readonly RouteRecordRaw[]
  statisticsLink?: StatisticsFeatureLink
  navigationLink?: NavigationFeatureLink
}>

export const featureRegistry: Readonly<Record<string, FeatureContribution>> = Object.freeze({
  'pohjolan-malja': pohjolanMaljaFeature,
  divari: divariFeature,
  'sjal-ranking': sjalRankingFeature,
})

export function getEnabledFeatures(
  profile: Pick<OrganizationProfile, 'enabledFeatureIds'>,
  registry: Readonly<Record<string, FeatureContribution>> = featureRegistry,
): readonly FeatureContribution[] {
  return (profile.enabledFeatureIds ?? []).map((featureId) => {
    const feature = registry[featureId]
    if (!feature) throw new Error(`Unknown organization feature "${featureId}".`)
    return feature
  })
}

export function getEnabledFeatureRoutes(
  profile: Pick<OrganizationProfile, 'enabledFeatureIds'>,
  registry: Readonly<Record<string, FeatureContribution>> = featureRegistry,
): RouteRecordRaw[] {
  return getEnabledFeatures(profile, registry).flatMap((feature) => [...feature.routes])
}

export function getStatisticsFeatureLinks(
  profile: Pick<OrganizationProfile, 'enabledFeatureIds'>,
  registry: Readonly<Record<string, FeatureContribution>> = featureRegistry,
): readonly StatisticsFeatureLink[] {
  return getEnabledFeatures(profile, registry).flatMap((feature) =>
    feature.statisticsLink ? [feature.statisticsLink] : [],
  )
}

export function getNavigationFeatureLinks(
  profile: Pick<OrganizationProfile, 'enabledFeatureIds'>,
  registry: Readonly<Record<string, FeatureContribution>> = featureRegistry,
): readonly NavigationFeatureLink[] {
  return getEnabledFeatures(profile, registry).flatMap((feature) =>
    feature.navigationLink ? [feature.navigationLink] : [],
  )
}

function collectRoutes(
  routes: readonly RouteRecordRaw[],
  parentPath = '',
): Array<{ path: string; name: string | undefined }> {
  return routes.flatMap((route) => {
    const normalizedParent = parentPath === '/' ? '' : parentPath.replace(/\/$/, '')
    const path = route.path.startsWith('/') ? route.path : `${normalizedParent}/${route.path}`
    const current: Array<{ path: string; name: string | undefined }> = []
    if (route.children?.length && route.name !== undefined) {
      current.push({ path, name: String(route.name) })
    } else if (!route.children?.length) {
      current.push({ path: path || '/', name: route.name?.toString() })
    }

    return [...current, ...collectRoutes(route.children ?? [], path)]
  })
}

export function composeFeatureRoutes(
  routes: RouteRecordRaw[],
  profile: Pick<OrganizationProfile, 'enabledFeatureIds'>,
  registry: Readonly<Record<string, FeatureContribution>> = featureRegistry,
): RouteRecordRaw[] {
  const featureRoutes = getEnabledFeatureRoutes(profile, registry)
  const rootIndex = routes.findIndex((route) => route.path === '/' && route.children)
  if (rootIndex === -1) throw new Error('Cannot register features without a root route.')

  const root = routes[rootIndex]
  if (!root?.children) throw new Error('Cannot register features without root route children.')

  const catchAllIndex = root.children.findIndex((route) => route.path.includes('catchAll'))
  if (catchAllIndex === -1) throw new Error('Cannot register features without a catch-all route.')

  const nextChildren = [...root.children]
  nextChildren.splice(catchAllIndex, 0, ...featureRoutes)
  const nextRoutes = routes.map((route, index) =>
    index === rootIndex ? { ...route, children: nextChildren } : route,
  )

  const allRoutes = collectRoutes(nextRoutes)
  const seenPaths = new Set<string>()
  const seenNames = new Set<string>()
  for (const route of allRoutes) {
    if (seenPaths.has(route.path)) {
      throw new Error(`Duplicate route path "${route.path}" while registering features.`)
    }
    seenPaths.add(route.path)

    if (route.name === undefined) continue
    if (seenNames.has(route.name)) {
      throw new Error(`Duplicate route name "${route.name}" while registering features.`)
    }
    seenNames.add(route.name)
  }

  return nextRoutes
}
