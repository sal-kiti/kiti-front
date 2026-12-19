import { describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import routes, { menuPages } from '@/router/routes'
import salProfile from '@/organization/profiles/sal'
import MainLayout from '@/layouts/MainLayout.vue'
import { installLegacyRouteCompatibility, legacyHashPath } from '@/router/legacy'

vi.unmock('vue-i18n')

describe('application routes', () => {
  const router = createRouter({ history: createMemoryHistory('/new/'), routes })
  installLegacyRouteCompatibility(router, () => '')

  it('provides a localized home page title', () => {
    expect(router.resolve('/').meta.titleKey).toBe('home.title')
  })

  it('uses the shared layout and the selected profile home page for the root route', () => {
    const rootRoute = routes.find((route) => route.path === '/')
    const homeRoute = rootRoute?.children?.find((route) => route.path === '')

    expect(rootRoute?.component).toBe(MainLayout)
    expect(homeRoute?.component).toBe(salProfile.homePage)
  })

  it('uses the prefetchable menu page loaders for the main menu routes', () => {
    const component = (path: string) => router.resolve(path).matched.at(-1)?.components?.default

    expect(component('/events')).toBe(menuPages.events)
    expect(component('/competitions')).toBe(menuPages.competitions)
    expect(component('/statistics')).toBe(menuPages.statistics)
    expect(component('/records')).toBe(menuPages.records)
    expect(component('/athletes')).toBe(menuPages.athletes)
  })

  it('leaves the sections that the profile hides out of the routes and menu pages', async () => {
    vi.resetModules()
    vi.doMock('@/organization/active', () => ({
      getActiveOrganizationProfile: () => ({ ...salProfile, hiddenSections: ['records'] }),
    }))
    try {
      const hidden = await import('@/router/routes')
      const hiddenRouter = createRouter({ history: createMemoryHistory(), routes: hidden.default })

      expect(hiddenRouter.resolve('/records').meta.titleKey).toBe('error_404')
      expect(hiddenRouter.hasRoute('record-search')).toBe(false)
      expect(Object.keys(hidden.menuPages)).toEqual([
        'events',
        'competitions',
        'statistics',
        'athletes',
      ])
    } finally {
      vi.doUnmock('@/organization/active')
      vi.resetModules()
    }
  })

  it('leaves disabled profile features out of the routes', () => {
    expect(router.resolve('/divari').meta.titleKey).toBe('error_404')
    expect(router.resolve('/statistics/ranking').meta.titleKey).toBe('error_404')
  })

  it('resolves event routes and their accessible page titles under a public base path', () => {
    expect(router.resolve('/events').meta).toMatchObject({
      titleKey: 'event.title',
      titleCount: 2,
    })
    const detail = router.resolve({ name: 'event-details', params: { id: 42 } })
    expect(detail.href).toBe('/new/events/42')
    expect(detail.meta.titleKey).toBe('event.title')
    const create = router.resolve('/events/create')
    expect(create.name).toBe('event-create')
    expect(create.href).toBe('/new/events/create')
    expect(create.meta).toMatchObject({ titleKey: 'event.create', requiresAuth: true })
  })

  it('resolves unmatched paths to the not-found page', () => {
    expect(router.resolve('/missing').meta.titleKey).toBe('error_404')
  })

  it('resolves the judge information page with a localized title', () => {
    const judges = router.resolve({ name: 'info-judges', query: { sport: '1' } })
    expect(judges.href).toBe('/new/info/judges?sport=1')
    expect(judges.meta.titleKey).toBe('info_page.judges')
  })

  it('keeps the legacy athlete check page directly accessible', () => {
    const check = router.resolve({ name: 'athlete-check' })
    expect(check.href).toBe('/new/info/athlete-check')
    expect(check.meta).toMatchObject({ titleKey: 'tools.athlete_check' })
    expect(check.meta.requiresAuth).toBeUndefined()
  })

  it('resolves the athlete import page as protected', () => {
    const page = router.resolve({ name: 'athlete-import' })
    expect(page.href).toBe('/new/info/athlete-import')
    expect(page.meta).toMatchObject({ titleKey: 'athlete_import.title', requiresAuth: true })
  })

  it('resolves the Pelias import page as protected', () => {
    const page = router.resolve({ name: 'result-import-pelias' })
    expect(page.href).toBe('/new/pelias/import')
    expect(page.meta).toMatchObject({ titleKey: 'pelias.title', requiresAuth: true })
  })

  it('resolves the Pohjolan malja statistics page', () => {
    const malja = router.resolve({ name: 'statistics-malja' })
    expect(malja.href).toBe('/new/statistics/malja')
    expect(malja.meta).toMatchObject({ titleKey: 'stats.pohjolan_malja', requiresAuth: true })
  })

  it('resolves competition detail links under a public base path', () => {
    expect(router.resolve({ name: 'competition-search' }).href).toBe('/new/competitions')
    const create = router.resolve({ name: 'competition-create', params: { id: 42 } })
    expect(create.href).toBe('/new/events/42/competitions/create')
    expect(create.meta).toMatchObject({ titleKey: 'competition.create', requiresAuth: true })
    const detail = router.resolve({ name: 'competition-details', params: { id: 1 } })
    expect(detail.href).toBe('/new/competitions/1')
    expect(detail.meta.titleKey).toBe('competition.title')
    const edit = router.resolve({ name: 'competition-edit', params: { id: 1 } })
    expect(edit.href).toBe('/new/competitions/1/edit')
    expect(edit.meta).toMatchObject({ titleKey: 'competition.edit', requiresAuth: true })
  })

  it('resolves result editing under a public base path', () => {
    const edit = router.resolve({ name: 'result-edit', params: { id: 8 } })
    expect(edit.href).toBe('/new/results/8/edit')
    expect(edit.meta).toMatchObject({ titleKey: 'result_edit.title', requiresAuth: true })
  })

  it('loads the event list page when navigating to it', async () => {
    await router.push('/events')
    expect(router.currentRoute.value.path).toBe('/events')
    expect(router.currentRoute.value.meta.titleKey).toBe('event.title')
  })

  it('redirects legacy routes to current routes and preserves query strings', async () => {
    await router.push('/athlete/search/?search=ada&load=1')
    expect(router.currentRoute.value.fullPath).toBe('/athletes?search=ada&load=1')

    await router.push(
      '/competition/search/?search=match&start=2024-01-01&level=1,2&future=1&load=1',
    )
    expect(router.currentRoute.value.fullPath).toBe(
      '/competitions?search=match&start=2024-01-01&level=1,2&future=1&load=1',
    )

    await router.push('/statistics/search/?sport=2&result_lte=10.5&load=1')
    expect(router.currentRoute.value.fullPath).toBe('/statistics?sport=2&result_lte=10.5&load=1')

    await router.push('/event/42/update?tab=contacts')
    expect(router.currentRoute.value.fullPath).toBe('/events/42/edit?tab=contacts')
    expect(router.currentRoute.value.meta.requiresAuth).toBe(true)

    await router.push('/event/42/competition/update/9')
    expect(router.currentRoute.value.fullPath).toBe('/competitions/9/edit')

    await router.push('/statistics/links/13/')
    expect(router.currentRoute.value.fullPath).toBe('/statistics/links/13')
  })

  it('redirects other legacy list and information routes', async () => {
    const destinations = [
      ['/athlete/42', '/athletes/42'],
      ['/competition/search/', '/competitions'],
      ['/competition/6', '/competitions/6'],
      ['/competition/6/import', '/competitions/6/import'],
      ['/event/create/', '/events/create'],
      ['/event/42', '/events/42'],
      ['/event/42/competition/create/', '/events/42/competitions/create'],
      ['/result/17/update/', '/results/17/edit'],
      ['/athlete/check/', '/info/athlete-check'],
      ['/athlete/import/', '/info/athlete-import'],
      ['/info/sport/', '/info/sports'],
      ['/info/judge/', '/info/judges'],
      ['/info/organization/', '/info/organizations'],
      ['/info/competitiontype/6/', '/info/competition-types/6'],
      ['/statistics/search/', '/statistics'],
    ] as const

    for (const [source, destination] of destinations) {
      await router.push(source)
      expect(router.currentRoute.value.path).toBe(destination)
    }

    await router.push('/athlete/check/')
    expect(router.currentRoute.value.path).toBe('/info/athlete-check')
    expect(router.currentRoute.value.meta.requiresAuth).toBeUndefined()

    expect(router.resolve('/events/').meta.titleKey).toBe('event.title')
    expect(router.resolve('/records/').meta.titleKey).toBe('record')
    expect(router.resolve('/info/').meta.titleKey).toBe('info')
    expect(router.resolve('/statistics/malja/').meta.titleKey).toBe('stats.pohjolan_malja')
    expect(router.resolve('/statistics/links/13/').params.id).toBe('13')
  })

  it('supports old hash-history URLs and leaves ordinary hashes alone', () => {
    expect(legacyHashPath('#/athlete/search/?search=ada')).toBe('/athlete/search/?search=ada')
    expect(legacyHashPath('#/')).toBeNull()
    expect(legacyHashPath('#section')).toBeNull()
  })

  it('opens legacy hash-history deep links and canonicalizes their path', async () => {
    const legacyRouter = createRouter({ history: createMemoryHistory('/new/'), routes })
    installLegacyRouteCompatibility(legacyRouter, () => '#/event/42/update/?tab=contacts')

    await legacyRouter.push('/')

    expect(legacyRouter.currentRoute.value.fullPath).toBe('/events/42/edit?tab=contacts')
    expect(legacyRouter.currentRoute.value.meta.requiresAuth).toBe(true)
    expect(legacyRouter.resolve(legacyRouter.currentRoute.value.fullPath).href).toBe(
      '/new/events/42/edit?tab=contacts',
    )
  })

  it('preserves the year in a legacy Pohjolan malja hash bookmark', async () => {
    const legacyRouter = createRouter({ history: createMemoryHistory('/new/'), routes })
    installLegacyRouteCompatibility(legacyRouter, () => '#/statistics/malja/?year=2022')

    await legacyRouter.push('/')

    expect(legacyRouter.currentRoute.value.fullPath).toBe('/statistics/malja?year=2022')
    expect(legacyRouter.currentRoute.value.meta.requiresAuth).toBe(true)
    expect(legacyRouter.resolve(legacyRouter.currentRoute.value.fullPath).href).toBe(
      '/new/statistics/malja?year=2022',
    )
  })

  it('registers legacy admin and history routes', () => {
    expect(router.resolve('/results/record/5/').matched.at(-1)?.path).toBe(
      '/results/:model_name/:object_id/',
    )
    expect(router.resolve('/results/record/5/history/').meta.legacyAdminHistory).toBe(true)
  })

  it('redirects legacy admin and history URLs to Django', async () => {
    const replace = vi.fn()
    const originalWindow = window
    const previousAdminUrl = import.meta.env.VITE_APP_ADMIN_URL
    vi.stubGlobal('window', { location: { replace } })
    vi.stubEnv('VITE_APP_ADMIN_URL', 'https://backend.example.test/admin/')

    try {
      await router.push('/results/record/5/')
      expect(replace).toHaveBeenLastCalledWith(
        'https://backend.example.test/admin/results/record/5/',
      )

      await router.push('/results/competition/42/history/')
      expect(replace).toHaveBeenLastCalledWith(
        'https://backend.example.test/admin/results/competition/42/history/',
      )
    } finally {
      vi.stubGlobal('window', originalWindow)
      vi.stubEnv('VITE_APP_ADMIN_URL', previousAdminUrl || '')
    }
  })
})
