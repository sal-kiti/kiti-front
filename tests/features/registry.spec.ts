import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import { describe, expect, it } from 'vitest'
import {
  composeFeatureRoutes,
  getEnabledFeatureRoutes,
  getFeatureLinks,
  getResultImportFormats,
  hasStatisticsFilter,
  isFeatureLinkVisible,
  type FeatureLink,
} from '@/features/registry'
import { installLegacyRouteCompatibility } from '@/router/legacy'
import { pohjolanMaljaFeature } from '@/features/pohjolanMalja'
import { divariFeature } from '@/features/divari'
import { peliasFeature } from '@/features/pelias'
import { siusImportFeature } from '@/features/siusImport'
import { statisticsDivisionsFeature } from '@/features/statisticsDivisions'
import { statisticsGenderFeature } from '@/features/statisticsGender'
import { authenticatedUser, staffUser, unauthenticatedUser } from '../fixtures/users'
import { buildFeature, buildFeatureRoute } from '../fixtures/features'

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
    const profile = { features: [pohjolanMaljaFeature] }
    const routes = getEnabledFeatureRoutes(profile)
    const links = getFeatureLinks(profile, 'statisticsLink')

    expect(routes).toEqual([pohjolanMaljaFeature.routes[0]])
    expect(links).toEqual([pohjolanMaljaFeature.statisticsLink])
    expect(routes[0]?.meta).toMatchObject({
      titleKey: 'stats.pohjolan_malja',
      requiresAuth: true,
    })
  })

  it('contributes no route or statistics link when disabled', () => {
    const profile = { features: [] }

    expect(getEnabledFeatureRoutes(profile)).toEqual([])
    expect(getFeatureLinks(profile, 'statisticsLink')).toEqual([])
  })

  it('contributes a public navigation link for Divari', () => {
    expect(getFeatureLinks({ features: [divariFeature] }, 'navigationLink')).toEqual([
      expect.objectContaining({
        routeName: 'divari',
        titleKey: 'divari.title',
        visibility: 'public',
      }),
    ])
  })

  it('contributes the read-only and write Divari routes', () => {
    const routes = getEnabledFeatureRoutes({ features: [divariFeature] })

    expect(routes.map((route) => route.name)).toEqual([
      'divari',
      'divari-competition-add',
      'divari-competition',
      'divari-import',
    ])
  })

  it('keeps disabled direct, trailing-slash, and legacy hash URLs at not found', async () => {
    const routes = composeFeatureRoutes(shellRoutes, { features: [] })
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
    const routes = composeFeatureRoutes(shellRoutes, { features: [pohjolanMaljaFeature] })
    const children = routes[0]?.children ?? []

    expect(children.findIndex((route) => route.name === 'statistics-malja')).toBeLessThan(
      children.findIndex((route) => route.path.includes('catchAll')),
    )
  })

  it('rejects route path and route name collisions', () => {
    const collision = buildFeature({
      routes: [buildFeatureRoute({ path: 'statistics', name: 'other-statistics' })],
    })

    expect(() => composeFeatureRoutes(shellRoutes, { features: [collision] })).toThrow(
      'Duplicate route path "/statistics"',
    )
  })

  it('rejects route name collisions even when paths differ', () => {
    const collision = buildFeature({
      routes: [buildFeatureRoute({ path: 'alternate-statistics', name: 'statistics' })],
    })

    expect(() => composeFeatureRoutes(shellRoutes, { features: [collision] })).toThrow(
      'Duplicate route name "statistics"',
    )
  })

  it('freezes a defined feature, its routes, links and import formats', () => {
    expect(Object.isFrozen(pohjolanMaljaFeature)).toBe(true)
    expect(Object.isFrozen(pohjolanMaljaFeature.routes[0])).toBe(true)
    expect(Object.isFrozen(pohjolanMaljaFeature.statisticsLink)).toBe(true)
    expect(Object.isFrozen(divariFeature.navigationLink)).toBe(true)
    expect(Object.isFrozen(peliasFeature.infoLink)).toBe(true)
    expect(Object.isFrozen(siusImportFeature.resultImportFormats?.[0])).toBe(true)
    expect(Object.isFrozen(statisticsDivisionsFeature.statisticsFilters)).toBe(true)
  })

  it('adds the division filter to the statistics search only when enabled', () => {
    expect(hasStatisticsFilter({ features: [statisticsDivisionsFeature] }, 'division')).toBe(true)
    expect(hasStatisticsFilter({ features: [pohjolanMaljaFeature] }, 'division')).toBe(false)
    expect(hasStatisticsFilter({ features: [statisticsGenderFeature] }, 'gender')).toBe(true)
    expect(hasStatisticsFilter({ features: [statisticsGenderFeature] }, 'division')).toBe(false)
    expect(statisticsDivisionsFeature.routes).toEqual([])
  })

  it('contributes the Pelias import route and its Info page link', () => {
    const profile = { features: [peliasFeature] }

    expect(getEnabledFeatureRoutes(profile).map((route) => route.name)).toEqual([
      'result-import-pelias',
    ])
    expect(getFeatureLinks(profile, 'infoLink')).toEqual([
      expect.objectContaining({ routeName: 'result-import-pelias', visibility: 'authenticated' }),
    ])
  })

  it('contributes the SIUS import format, whose parser loads on demand', async () => {
    const [format] = getResultImportFormats({ features: [divariFeature, siusImportFeature] })
    const file = new File([',Rank,Bib No,Name,Nation,Total\n,1,123,Example Ada,ORG,90'], 'r.csv')

    expect(format).toMatchObject({
      id: 'sius',
      extensions: ['.csv'],
      requiresDefaultCategory: true,
    })
    await expect(format!.read(file)).resolves.toEqual([
      expect.objectContaining({ sport_id: '123', first_name: 'Ada', last_name: 'Example' }),
    ])
    expect(getResultImportFormats({ features: [divariFeature] })).toEqual([])
  })

  it.each([
    ['public', 'loading', unauthenticatedUser, true],
    ['authenticated', 'loading', authenticatedUser, false],
    ['authenticated', 'ready', unauthenticatedUser, false],
    ['authenticated', 'ready', authenticatedUser, true],
    ['staff', 'ready', authenticatedUser, false],
    ['staff', 'ready', staffUser, true],
  ] as const)('shows a %s link while the user is %s: %#', (visibility, userStatus, user, shown) => {
    const link: FeatureLink = { routeName: 'fixture', titleKey: 'fixture', visibility }

    expect(isFeatureLinkVisible(link, { userStatus, user })).toBe(shown)
  })
})
