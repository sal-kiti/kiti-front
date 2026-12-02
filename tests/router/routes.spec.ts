import { describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import routes from '@/router/routes'

vi.unmock('vue-i18n')

describe('application routes', () => {
  const router = createRouter({ history: createMemoryHistory('/new/'), routes })

  it('provides a localized home page title', () => {
    expect(router.resolve('/').meta.titleKey).toBe('home.title')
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

  it('resolves the athlete check page as protected', () => {
    const check = router.resolve({ name: 'athlete-check' })
    expect(check.href).toBe('/new/info/athlete-check')
    expect(check.meta).toMatchObject({ titleKey: 'tools.athlete_check', requiresAuth: true })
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
    expect(malja.meta.titleKey).toBe('stats.pohjolan_malja')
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
})
