import type { Component } from 'vue'
import type { RouteRecordRaw } from 'vue-router'

export type HomePageLoader = () => Promise<{ default: Component }>

const e2eFixtureHomePage: HomePageLoader = () =>
  import('@/organization/testing/E2eFixtureHomePage.vue')

export const homePageRegistry = Object.freeze({
  default: () => import('@/pages/IndexPage.vue'),
  sjal: () => import('@/pages/SjalHomePage.vue'),
  ...(import.meta.env.DEV && String(import.meta.env.VITE_APP_ENABLE_TEST_PROFILE) === 'true'
    ? { 'e2e-fixture': e2eFixtureHomePage }
    : {}),
}) satisfies Readonly<Record<string, HomePageLoader>>

export function resolveHomePageLoader(
  homePageId: string,
  registry: Readonly<Record<string, HomePageLoader>> = homePageRegistry,
): HomePageLoader | undefined {
  return registry[homePageId]
}

export function createHomePageRoute(
  homePageId: string,
  registry: Readonly<Record<string, HomePageLoader>> = homePageRegistry,
): RouteRecordRaw | undefined {
  const component = resolveHomePageLoader(homePageId, registry)
  return component ? { path: '', component, meta: { titleKey: 'home.title' } } : undefined
}
