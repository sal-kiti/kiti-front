import type { RouteLocationGeneric, RouteRecordRaw, Router } from 'vue-router'
import { legacyAdminUrl } from '@/utils/url'

function redirectTo(path: string | ((to: RouteLocationGeneric) => string)) {
  return (to: RouteLocationGeneric) => ({
    path: typeof path === 'string' ? path : path(to),
    query: to.query,
    hash: to.hash,
  })
}

const parameter = (to: RouteLocationGeneric, name: string) =>
  encodeURIComponent(String(to.params[name]))

export function redirectToLegacyAdmin(
  modelName: string,
  objectId: string,
  history = false,
  navigate: (url: string) => void = (url) => window.location.replace(url),
) {
  navigate(legacyAdminUrl(modelName, objectId, history))
}

function adminRedirect(history = false) {
  return (to: RouteLocationGeneric) => {
    const modelName = to.params.model_name
    const objectId = to.params.object_id
    if (typeof modelName !== 'string' || typeof objectId !== 'string') return false
    redirectToLegacyAdmin(modelName, objectId, history)
    return false
  }
}

export const legacyRoutes: RouteRecordRaw[] = [
  { path: 'athlete/check/', redirect: redirectTo('/info/athlete-check') },
  { path: 'athlete/import/', redirect: redirectTo('/info/athlete-import') },
  { path: 'athlete/search/', redirect: redirectTo('/athletes') },
  {
    path: 'athlete/:athlete_id',
    redirect: redirectTo((to) => `/athletes/${parameter(to, 'athlete_id')}`),
  },
  { path: 'competition/search/', redirect: redirectTo('/competitions') },
  {
    path: 'competition/:competition_id/import',
    redirect: redirectTo((to) => `/competitions/${parameter(to, 'competition_id')}/import`),
  },
  {
    path: 'competition/:competition_id',
    redirect: redirectTo((to) => `/competitions/${parameter(to, 'competition_id')}`),
  },
  { path: 'event/create/', redirect: redirectTo('/events/create') },
  {
    path: 'event/:event_id/competition/create/',
    redirect: redirectTo((to) => `/events/${parameter(to, 'event_id')}/competitions/create`),
  },
  {
    path: 'event/:event_id/competition/update/:competition_id',
    redirect: redirectTo((to) => `/competitions/${parameter(to, 'competition_id')}/edit`),
  },
  {
    path: 'event/:event_id/update',
    redirect: redirectTo((to) => `/events/${parameter(to, 'event_id')}/edit`),
  },
  {
    path: 'event/:event_id',
    redirect: redirectTo((to) => `/events/${parameter(to, 'event_id')}`),
  },
  {
    path: 'result/:result_id/update/',
    redirect: redirectTo((to) => `/results/${parameter(to, 'result_id')}/edit`),
  },
  {
    path: 'info/competitiontype/:competition_type_id/',
    redirect: redirectTo((to) => `/info/competition-types/${parameter(to, 'competition_type_id')}`),
  },
  { path: 'info/judge/', redirect: redirectTo('/info/judges') },
  { path: 'info/organization/', redirect: redirectTo('/info/organizations') },
  { path: 'info/sport/', redirect: redirectTo('/info/sports') },
  { path: 'statistics/search/', redirect: redirectTo('/statistics') },
  {
    path: 'results/:model_name/:object_id/history/',
    component: () => import('@/pages/ErrorNotFound.vue'),
    beforeEnter: adminRedirect(true),
    meta: { legacyAdminHistory: true },
  },
  {
    path: 'results/:model_name/:object_id/',
    component: () => import('@/pages/ErrorNotFound.vue'),
    beforeEnter: adminRedirect(),
  },
]

export function legacyHashPath(hash: string): string | null {
  if (!hash.startsWith('#/')) return null
  const path = hash.slice(1)
  return path === '/' ? null : path
}

export function installLegacyRouteCompatibility(router: Router, getInitialHash: () => string) {
  let checkedInitialHash = false
  router.beforeEach((to) => {
    if (!checkedInitialHash) {
      checkedInitialHash = true
      if (to.path === '/') {
        const path = legacyHashPath(getInitialHash())
        if (path) return path
      }
    }

    let path = to.path
    while (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1)
    if (path !== to.path) return { path, query: to.query, hash: to.hash }
  })
}
