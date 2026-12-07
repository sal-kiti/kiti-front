import { defineBoot } from '#q-app'
import type { Router } from 'vue-router'
import { watch, type Ref } from 'vue'
import { useAppStore } from '@/stores/app'
import { i18n } from '@/boot/i18n'
import { organizationProfileResolution } from '@/organization/profile'

/** Blocks protected routes until user information is ready, then redirects anonymous users. */
export function installAuthGuard(router: Router, app: ReturnType<typeof useAppStore>) {
  router.beforeEach((to) => {
    if (to.meta?.requiresAuth) {
      if (app.userStatus !== 'ready') return false
      if (!app.user.is_authenticated) {
        return { path: '/login', query: { next: router.resolve(to.fullPath).href } }
      }
    }
  })
}

export function installUserLanguageRefresh(
  locale: Ref<string>,
  app: ReturnType<typeof useAppStore>,
) {
  return watch(locale, () => void app.loadUserInfo(true), { flush: 'sync' })
}

export default defineBoot(async ({ router }) => {
  if (organizationProfileResolution.status === 'invalid') return

  const app = useAppStore()
  installUserLanguageRefresh(i18n.global.locale, app)
  await app.loadUserInfo()
  installAuthGuard(router, app)
})
