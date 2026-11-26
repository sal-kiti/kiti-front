import { defineBoot } from '#q-app'
import { useAppStore } from '@/stores/app'

export default defineBoot(async ({ router }) => {
  const app = useAppStore()
  console.log('Auth boot - loading current user info')
  // Load current user once on initial load (handles coming from external login)
  await app.loadUserInfo().catch(() => {})

  // Optional: protect routes that need auth
  router.beforeEach((to) => {
    if (to.meta?.requiresAuth && !app.user.is_authenticated) {
      return { path: '/login', query: { next: to.fullPath } }
    }
  })
})
