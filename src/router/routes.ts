import type { RouteRecordRaw } from 'vue-router'
import MainLayout from '@/layouts/MainLayout.vue'
import { getActiveOrganizationProfile } from '@/organization/active'
import { createHomePageRoute } from '@/organization/homePages'
import { isSectionEnabled } from '@/organization/profile'
import { composeFeatureRoutes } from '@/features/registry'
import type { PageLoader } from '@/features/prefetch'
import { legacyRoutes } from './legacy'

const profile = getActiveOrganizationProfile()
const recordsEnabled = isSectionEnabled(profile, 'records')
const recordSearchPage = () => import('@/pages/RecordSearch.vue')

/** The main menu's pages, which are prefetched once the first page has rendered. */
export const menuPages = {
  events: () => import('@/pages/EventList.vue'),
  competitions: () => import('@/pages/CompetitionSearch.vue'),
  statistics: () => import('@/pages/StatisticsSearch.vue'),
  ...(recordsEnabled && { records: recordSearchPage }),
  athletes: () => import('@/pages/AthleteSearch.vue'),
} satisfies Record<string, PageLoader>

const coreRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    // Every page uses the layout, so it is part of the entry chunk instead of a later request.
    component: MainLayout,
    children: [
      createHomePageRoute(profile.homePage),
      {
        path: 'events',
        component: menuPages.events,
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
        component: menuPages.competitions,
        meta: { titleKey: 'competition.title', titleCount: 2 },
      },
      {
        path: 'competitions/:id/import',
        name: 'result-import',
        component: () => import('@/pages/ResultImport.vue'),
        meta: { titleKey: 'result_import.title', requiresAuth: true },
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
        component: menuPages.statistics,
        meta: { titleKey: 'statistics' },
      },
      {
        path: 'statistics/links/:id?',
        name: 'statistics-links',
        component: () => import('@/pages/StatisticsLinks.vue'),
        meta: { titleKey: 'statistics' },
      },
      ...(recordsEnabled
        ? [
            {
              path: 'records',
              name: 'record-search',
              component: recordSearchPage,
              meta: { titleKey: 'record', titleCount: 2 },
            },
          ]
        : []),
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
        component: menuPages.athletes,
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

export default composeFeatureRoutes(coreRoutes, profile)
