import { defineBoot } from '#q-app'
import type { Router } from 'vue-router'
import { watch, type Ref } from 'vue'
import { useAppStore } from '@/stores/app'
import { i18n } from '@/boot/i18n'

/**
 * Lets protected routes wait for the user lookup, blocks them if it fails and redirects anonymous
 * users to login. Public routes do not wait.
 */
export function installAuthGuard(router: Router, app: ReturnType<typeof useAppStore>) {
  router.beforeEach(async (to) => {
    if (!to.meta?.requiresAuth) return
    await app.whenUserSettled()
    if (app.userStatus !== 'ready') return false
    if (!app.user.is_authenticated) {
      return { path: '/login', query: { next: router.resolve(to.fullPath).href } }
    }
  })
}

export function installUserLanguageRefresh(
  locale: Ref<string>,
  app: ReturnType<typeof useAppStore>,
) {
  return watch(locale, () => void app.loadUserInfo(true), { flush: 'sync' })
}

// The user lookup does not delay the first render; pages react to the user status.
export default defineBoot(({ router }) => {
  const app = useAppStore()
  installUserLanguageRefresh(i18n.global.locale, app)
  void app.loadUserInfo()
  installAuthGuard(router, app)
})
