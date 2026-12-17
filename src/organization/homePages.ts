import type { Component } from 'vue'
import type { RouteRecordRaw } from 'vue-router'

export type HomePageLoader = () => Promise<{ default: Component }>

export function createHomePageRoute(homePage: HomePageLoader): RouteRecordRaw {
  return { path: '', component: homePage, meta: { titleKey: 'home.title' } }
}
