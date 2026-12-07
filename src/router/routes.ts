import type { RouteRecordRaw } from 'vue-router'
import { organizationProfileResolution } from '@/organization/profile'
import { createHomePageRoute } from '@/organization/homePages'
import { legacyRoutes } from './legacy'

const homePageRoute = createHomePageRoute(
  organizationProfileResolution.status === 'ready'
    ? organizationProfileResolution.profile.homePageId
    : 'default',
)
if (!homePageRoute) {
  throw new Error('Configured home page has no registered route.')
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      homePageRoute,
      {
        path: 'events',
        component: () => import('@/pages/EventList.vue'),
        meta: { titleKey: 'event.title', titleCount: 2 },
      },
      {
        path: 'events/create',
        name: 'event-create',
        component: () => import('@/pages/EventEdit.vue'),
        meta: { titleKey: 'event.create', requiresAuth: true },
      },
      {
        path: 'events/:id',
        name: 'event-details',
        component: () => import('@/pages/EventDetail.vue'),
        meta: { titleKey: 'event.title' },
      },
      {
        path: 'events/:id/edit',
        name: 'event-edit',
        component: () => import('@/pages/EventEdit.vue'),
        meta: { titleKey: 'event.edit', requiresAuth: true },
      },
      {
        path: 'events/:id/competitions/create',
        name: 'competition-create',
        component: () => import('@/pages/CompetitionCreate.vue'),
        meta: { titleKey: 'competition.create', requiresAuth: true },
      },
      {
        path: 'competitions',
        name: 'competition-search',
        component: () => import('@/pages/CompetitionSearch.vue'),
        meta: { titleKey: 'competition.title', titleCount: 2 },
      },
      {
        path: 'competitions/:id/import',
        name: 'result-import',
        component: () => import('@/pages/ResultImport.vue'),
        meta: { titleKey: 'result_import.title', requiresAuth: true },
      },
      {
        path: 'pelias/import',
        name: 'result-import-pelias',
        component: () => import('@/pages/PeliasImport.vue'),
        meta: { titleKey: 'pelias.title', requiresAuth: true },
      },
      {
        path: 'results/:id/edit',
        name: 'result-edit',
        component: () => import('@/pages/ResultEdit.vue'),
        meta: { titleKey: 'result_edit.title', requiresAuth: true },
      },
      {
        path: 'competitions/:id',
        name: 'competition-details',
        component: () => import('@/pages/CompetitionDetail.vue'),
        meta: { titleKey: 'competition.title' },
      },
      {
        path: 'competitions/:id/edit',
        name: 'competition-edit',
        component: () => import('@/pages/CompetitionCreate.vue'),
        meta: { titleKey: 'competition.edit', requiresAuth: true },
      },
      {
        path: 'statistics',
        name: 'statistics',
        component: () => import('@/pages/StatisticsSearch.vue'),
        meta: { titleKey: 'statistics' },
      },
      {
        path: 'statistics/links/:id?',
        name: 'statistics-links',
        component: () => import('@/pages/StatisticsLinks.vue'),
        meta: { titleKey: 'statistics' },
      },
      {
        path: 'statistics/malja',
        name: 'statistics-malja',
        component: () => import('@/pages/StatisticsPohjolanMalja.vue'),
        meta: { titleKey: 'stats.pohjolan_malja', requiresAuth: true },
      },
      {
        path: 'records',
        name: 'record-search',
        component: () => import('@/pages/RecordSearch.vue'),
        meta: { titleKey: 'record', titleCount: 2 },
      },
      {
        path: 'info',
        name: 'info',
        component: () => import('@/pages/InfoIndex.vue'),
        meta: { titleKey: 'info' },
      },
      {
        path: 'info/sports',
        name: 'info-sport',
        component: () => import('@/pages/InfoSport.vue'),
        meta: { titleKey: 'info_page.sport' },
      },
      {
        path: 'info/judges',
        name: 'info-judges',
        component: () => import('@/pages/InfoJudges.vue'),
        meta: { titleKey: 'info_page.judges' },
      },
      {
        path: 'info/athlete-check',
        name: 'athlete-check',
        component: () => import('@/pages/AthleteCheck.vue'),
        meta: { titleKey: 'tools.athlete_check' },
      },
      {
        path: 'info/athlete-import',
        name: 'athlete-import',
        component: () => import('@/pages/AthleteImport.vue'),
        meta: { titleKey: 'athlete_import.title', requiresAuth: true },
      },
      {
        path: 'info/organizations',
        name: 'info-organization',
        component: () => import('@/pages/InfoOrganizations.vue'),
        meta: { titleKey: 'info_page.organization' },
      },
      {
        path: 'info/competition-types/:id',
        name: 'info-competition-type',
        component: () => import('@/pages/InfoCompetitionType.vue'),
        meta: { titleKey: 'info_page.competition_type' },
      },
      {
        path: 'athletes',
        name: 'athlete-search',
        component: () => import('@/pages/AthleteSearch.vue'),
        meta: { titleKey: 'athlete', titleCount: 2 },
      },
      {
        path: 'athletes/:id',
        name: 'athlete-details',
        component: () => import('@/pages/AthleteDetail.vue'),
        meta: { titleKey: 'athlete' },
      },
      ...legacyRoutes,
      {
        path: '/login',
        component: () => import('@/pages/LoginRedirect.vue'),
      },
      {
        path: '/logout',
        component: () => import('@/pages/LogoutRedirect.vue'),
      },
      {
        path: '/:catchAll(.*)*',
        component: () => import('@/pages/ErrorNotFound.vue'),
        meta: { titleKey: 'error_404' },
      },
    ],
  },
]

export default routes
