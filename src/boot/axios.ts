import { defineBoot } from '#q-app'
import axios from 'axios'
import type { Router } from 'vue-router'
import { i18n } from '@/boot/i18n'

const api = axios.create({
  baseURL: import.meta.env.VITE_APP_API_BASE_URL,
  withCredentials: true,
})

api.defaults.xsrfCookieName = 'csrftoken'
api.defaults.xsrfHeaderName = 'X-CSRFToken'
api.defaults.withXSRFToken = true

api.interceptors.request.use((config) => {
  config.headers['Accept-Language'] = i18n.global.locale.value
  return config
})

export function installAuthenticationRedirect(router: Router) {
  return api.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
      if (
        axios.isAxiosError(error) &&
        error.response?.status === 401 &&
        error.config?.url !== 'users/current/' &&
        router.currentRoute.value.path !== '/login'
      ) {
        const next = router.resolve(router.currentRoute.value.fullPath).href
        void router.push({ path: '/login', query: { next } }).catch((navigationError: unknown) => {
          console.error('Failed to redirect to login:', navigationError)
        })
      }
      throw error
    },
  )
}

export default defineBoot(({ app, router }) => {
  app.provide('api', api)
  installAuthenticationRedirect(router)
})

export { api }
