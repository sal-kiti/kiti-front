import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import { describe, expect, it } from 'vitest'
import {
  composeFeatureRoutes,
  getEnabledFeatureRoutes,
  getNavigationFeatureLinks,
  getStatisticsFeatureLinks,
  type FeatureContribution,
} from '@/features/registry'
import { installLegacyRouteCompatibility } from '@/router/legacy'
import { pohjolanMaljaFeature } from '@/features/pohjolanMalja'

const shellRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    component: {},
    children: [
      { path: 'statistics', name: 'statistics', component: {} },
      { path: '/:catchAll(.*)*', component: {}, meta: { titleKey: 'error_404' } },
    ],
  },
]

describe('feature registry', () => {
  it('contributes the Malja route and staff-visible statistics link when enabled', () => {
    const profile = { enabledFeatureIds: ['pohjolan-malja'] }
    const routes = getEnabledFeatureRoutes(profile)
    const links = getStatisticsFeatureLinks(profile)

    expect(routes).toEqual([pohjolanMaljaFeature.routes[0]])
    expect(links).toEqual([pohjolanMaljaFeature.statisticsLink])
    expect(routes[0]?.meta).toMatchObject({
      titleKey: 'stats.pohjolan_malja',
      requiresAuth: true,
    })
  })

  it('contributes no route or statistics link when disabled', () => {
    const profile = { enabledFeatureIds: [] }

    expect(getEnabledFeatureRoutes(profile)).toEqual([])
    expect(getStatisticsFeatureLinks(profile)).toEqual([])
  })

  it('contributes a public navigation link for Divari', () => {
    expect(getNavigationFeatureLinks({ enabledFeatureIds: ['divari'] })).toEqual([
      expect.objectContaining({
        routeName: 'divari',
        titleKey: 'divari.title',
        visibility: 'public',
      }),
    ])
  })

  it('contributes the read-only and write Divari routes', () => {
    const routes = getEnabledFeatureRoutes({ enabledFeatureIds: ['divari'] })

    expect(routes.map((route) => route.name)).toEqual([
      'divari',
      'divari-competition-add',
      'divari-competition',
      'divari-import',
    ])
  })

  it('keeps disabled direct, trailing-slash, and legacy hash URLs at not found', async () => {
    const routes = composeFeatureRoutes(shellRoutes, { enabledFeatureIds: [] })
    const router = createRouter({ history: createMemoryHistory('/new/'), routes })

    expect(router.resolve('/statistics/malja').meta.titleKey).toBe('error_404')
    await router.push('/statistics/malja/')
    expect(router.currentRoute.value.meta.titleKey).toBe('error_404')

    const legacyRouter = createRouter({ history: createMemoryHistory('/new/'), routes })
    installLegacyRouteCompatibility(legacyRouter, () => '#/statistics/malja/?year=2022')
    await legacyRouter.push('/')
    expect(legacyRouter.currentRoute.value.fullPath).toBe('/statistics/malja?year=2022')
    expect(legacyRouter.currentRoute.value.meta.titleKey).toBe('error_404')
  })

  it('inserts enabled feature routes before the not-found route', () => {
    const routes = composeFeatureRoutes(shellRoutes, { enabledFeatureIds: ['pohjolan-malja'] })
    const children = routes[0]?.children ?? []

    expect(children.findIndex((route) => route.name === 'statistics-malja')).toBeLessThan(
      children.findIndex((route) => route.path.includes('catchAll')),
    )
  })

  it('rejects route path and route name collisions', () => {
    const collision: FeatureContribution = {
      id: 'collision',
      routes: [{ path: 'statistics', name: 'other-statistics', component: {} }],
    }

    expect(() =>
      composeFeatureRoutes(shellRoutes, { enabledFeatureIds: ['collision'] }, { collision }),
    ).toThrow('Duplicate route path "/statistics"')
  })

  it('rejects route name collisions even when paths differ', () => {
    const collision: FeatureContribution = {
      id: 'collision',
      routes: [{ path: 'alternate-statistics', name: 'statistics', component: {} }],
    }

    expect(() =>
      composeFeatureRoutes(shellRoutes, { enabledFeatureIds: ['collision'] }, { collision }),
    ).toThrow('Duplicate route name "statistics"')
  })
})
