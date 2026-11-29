import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      {
        path: '',
        component: () => import('@/pages/IndexPage.vue'),
        meta: { titleKey: 'home.title' },
      },
      {
        path: 'events',
        component: () => import('@/pages/EventList.vue'),
        meta: { titleKey: 'event.title', titleCount: 2 },
      },
      {
        path: 'events/:id',
        name: 'event-details',
        component: () => import('@/pages/EventDetail.vue'),
        meta: { titleKey: 'event.title' },
      },
      {
        path: 'competitions',
        name: 'competition-search',
        component: () => import('@/pages/CompetitionSearch.vue'),
        meta: { titleKey: 'competition.title', titleCount: 2 },
      },
      {
        path: 'competitions/:id',
        name: 'competition-details',
        component: () => import('@/pages/CompetitionDetail.vue'),
        meta: { titleKey: 'competition.title' },
      },
      {
        path: 'statistics',
        name: 'statistics',
        component: () => import('@/pages/StatisticsSearch.vue'),
        meta: { titleKey: 'statistics' },
      },
      {
        path: 'records',
        name: 'record-search',
        component: () => import('@/pages/RecordSearch.vue'),
        meta: { titleKey: 'record', titleCount: 2 },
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
