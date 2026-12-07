import type { Component } from 'vue'
import type { RouteRecordRaw } from 'vue-router'

export type HomePageLoader = () => Promise<{ default: Component }>

export const homePageRegistry = Object.freeze({
  default: () => import('@/pages/IndexPage.vue'),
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
