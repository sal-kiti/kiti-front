import { defineBoot } from '#q-app'
import type { Router } from 'vue-router'
import { useAppStore } from '@/stores/app'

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

export default defineBoot(async ({ router }) => {
  const app = useAppStore()
  await app.loadUserInfo()
  installAuthGuard(router, app)
})
