import { AxiosError, AxiosHeaders, type AxiosAdapter, type AxiosResponse } from 'axios'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.unmock('vue-i18n')

import { api, installAuthenticationRedirect } from '@/boot/axios'
import { i18n } from '@/boot/i18n'

const originalAdapter = api.defaults.adapter
const interceptors: number[] = []

afterEach(() => {
  if (originalAdapter) api.defaults.adapter = originalAdapter
  else delete api.defaults.adapter
  for (const id of interceptors) api.interceptors.response.eject(id)
  interceptors.length = 0
  i18n.global.locale.value = 'en'
})

function installAdapter(status: number): void {
  const adapter: AxiosAdapter = (config) => {
    const response: AxiosResponse = {
      data: {},
      status,
      statusText: '',
      headers: new AxiosHeaders(),
      config,
    }
    return status < 400
      ? Promise.resolve(response)
      : Promise.reject(new AxiosError('Request failed', undefined, config, undefined, response))
  }
  api.defaults.adapter = adapter
}

describe('shared API client', () => {
  it('sends the active locale and preserves Django session and CSRF configuration', async () => {
    installAdapter(200)
    i18n.global.locale.value = 'fi'
    const response = await api.get('events/')
    expect(response.config.headers.get('Accept-Language')).toBe('fi')
    expect(response.config.withCredentials).toBe(true)
    expect(response.config.withXSRFToken).toBe(true)
    expect(response.config.xsrfCookieName).toBe('csrftoken')
    expect(response.config.xsrfHeaderName).toBe('X-CSRFToken')

    i18n.global.locale.value = 'en'
    expect((await api.get('events/')).config.headers.get('Accept-Language')).toBe('en')
  })

  it('redirects a 401 through login with the current route and propagates the error', async () => {
    const router = createRouter({ history: createMemoryHistory('/new/'), routes: [] })
    await router.push('/events/42?search=test')
    const push = vi.spyOn(router, 'push').mockResolvedValue(undefined)
    interceptors.push(installAuthenticationRedirect(router))
    installAdapter(401)

    await expect(api.get('events/42/')).rejects.toBeInstanceOf(AxiosError)
    expect(push).toHaveBeenCalledWith({
      path: '/login',
      query: { next: '/new/events/42?search=test' },
    })
    expect(router.resolve({ path: '/login' }).href).toBe('/new/login')
  })

  it.each([401, 403, 500])(
    'does not redirect a failed current-user request with status %i',
    async (status) => {
      const router = createRouter({ history: createMemoryHistory(), routes: [] })
      const push = vi.spyOn(router, 'push')
      interceptors.push(installAuthenticationRedirect(router))
      installAdapter(status)

      await expect(api.get('users/current/')).rejects.toBeInstanceOf(AxiosError)
      expect(push).not.toHaveBeenCalled()
    },
  )

  it('propagates 403 without redirecting', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [] })
    const push = vi.spyOn(router, 'push')
    interceptors.push(installAuthenticationRedirect(router))
    installAdapter(403)

    await expect(api.patch('events/42/', {})).rejects.toBeInstanceOf(AxiosError)
    expect(push).not.toHaveBeenCalled()
  })
})
