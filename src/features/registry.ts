import type { Component } from 'vue'
import type { RouteMeta, RouteRecordRaw } from 'vue-router'
import type { MessageLanguages, OrganizationProfile } from '@/organization/profile'

import type { ResultImportRow } from '@/utils/resultImport'

/** Who sees a link; visibility is not authorization, which the backend enforces. */
export type FeatureLinkVisibility = 'public' | 'authenticated' | 'staff'

export type FeatureLink = Readonly<{
  routeName: string
  titleKey: string
  visibility: FeatureLinkVisibility
}>

export type InfoFeatureLink = FeatureLink & Readonly<{ descriptionKey: string; linkKey: string }>

/** Where a feature can place a link: the statistics page, the main menu or the Info page. */
type FeatureLinks = Readonly<{
  statisticsLink: FeatureLink
  navigationLink: FeatureLink
  infoLink: InfoFeatureLink
}>
export type FeatureLinkSlot = keyof FeatureLinks

/** An additional file format offered on the competition result import page. */
export type ResultImportFormat = Readonly<{
  id: string
  labelKey: string
  extensions: readonly string[]
  invalidFileKey: string
  requiresDefaultCategory: boolean
  read: (file: File) => Promise<ResultImportRow[]>
}>

/** A lazily loaded feature page, so that it can be prefetched without being rendered. */
export type FeatureRoute = Readonly<{
  path: string
  name: string
  component: () => Promise<{ default: Component }>
  meta: RouteMeta
}>

/** An optional filter that a feature adds to the statistics search. */
export type StatisticsFilter = 'division' | 'gender'

/** Top-level translation namespaces the feature adds to the shared messages. */
export type FeatureMessages = Readonly<Record<MessageLanguages, Readonly<Record<string, unknown>>>>

export type FeatureContribution = Readonly<{
  id: string
  routes: readonly FeatureRoute[]
  messages?: FeatureMessages
  resultImportFormats?: readonly ResultImportFormat[]
  statisticsFilters?: readonly StatisticsFilter[]
}> &
  Partial<FeatureLinks>

const linkSlots: readonly FeatureLinkSlot[] = ['statisticsLink', 'navigationLink', 'infoLink']

/** Freezes a feature contribution, its routes, links and import formats. */
export function defineFeature(feature: FeatureContribution): FeatureContribution {
  const links = Object.fromEntries(
    linkSlots.flatMap((slot) => {
      const link = feature[slot]
      return link ? [[slot, Object.freeze({ ...link })]] : []
    }),
  )
  return Object.freeze({
    ...feature,
    ...links,
    routes: Object.freeze(feature.routes.map((route) => Object.freeze({ ...route }))),
    ...(feature.statisticsFilters && {
      statisticsFilters: Object.freeze([...feature.statisticsFilters]),
    }),
    ...(feature.resultImportFormats && {
      resultImportFormats: Object.freeze(
        feature.resultImportFormats.map((format) => Object.freeze({ ...format })),
      ),
    }),
  })
}

export function getEnabledFeatureRoutes(
  profile: Pick<OrganizationProfile, 'features'>,
): RouteRecordRaw[] {
  return profile.features.flatMap((feature) => [...feature.routes])
}

/** The links that the profile's features place in one slot, in feature order. */
export function getFeatureLinks<Slot extends FeatureLinkSlot>(
  profile: Pick<OrganizationProfile, 'features'>,
  slot: Slot,
): FeatureLinks[Slot][] {
  return profile.features.flatMap((feature) => {
    const link = (feature as Partial<FeatureLinks>)[slot]
    return link ? [link] : []
  })
}

/** Whether to show a link to the current user, who counts as anonymous until loaded. */
export function isFeatureLinkVisible(
  link: FeatureLink,
  app: Readonly<{
    userStatus: string
    user: Readonly<{ is_authenticated?: boolean; is_staff?: boolean }>
  }>,
): boolean {
  if (link.visibility === 'public') return true
  if (app.userStatus !== 'ready' || app.user.is_authenticated !== true) return false
  return link.visibility === 'authenticated' || app.user.is_staff === true
}

/** Whether an enabled feature adds the filter to the statistics search. */
export function hasStatisticsFilter(
  profile: Pick<OrganizationProfile, 'features'>,
  filter: StatisticsFilter,
): boolean {
  return profile.features.some((feature) => feature.statisticsFilters?.includes(filter))
}

export function getResultImportFormats(
  profile: Pick<OrganizationProfile, 'features'>,
): ResultImportFormat[] {
  return profile.features.flatMap((feature) => [...(feature.resultImportFormats ?? [])])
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
  profile: Pick<OrganizationProfile, 'features'>,
): RouteRecordRaw[] {
  const featureRoutes = getEnabledFeatureRoutes(profile)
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
