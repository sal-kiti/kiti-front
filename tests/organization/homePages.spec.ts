import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter, RouterLink } from 'vue-router'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import {
  createHomePageRoute,
  resolveHomePageLoader,
  type HomePageLoader,
} from '@/organization/homePages'
import { mountWithDefaults } from '../support/mount'

describe('home page registry', () => {
  it('resolves the default home page loader', () => {
    expect(resolveHomePageLoader('default')).toBeDefined()
  })

  it('resolves a fixture page without registering it in production', async () => {
    const fixtureComponent = defineComponent({ name: 'FixtureHome' })
    const fixtureLoader: HomePageLoader = async () => ({ default: fixtureComponent })
    const loader = resolveHomePageLoader('fixture', {
      default: fixtureLoader,
      fixture: fixtureLoader,
    })
    if (!loader) throw new Error('Fixture home page was not registered.')

    expect((await loader()).default).toBe(fixtureComponent)
  })

  it('renders a selected fixture home with navigation and the shared page title metadata', async () => {
    const fixtureComponent = defineComponent({
      name: 'FixtureHome',
      setup() {
        return () =>
          h('main', [
            h('h1', 'Fixture home'),
            h(RouterLink, { to: '/events' }, () => 'Browse events'),
          ])
      },
    })
    const fixtureLoader: HomePageLoader = async () => ({ default: fixtureComponent })
    const fixtureRegistry = { fixture: fixtureLoader }
    const homeRoute = createHomePageRoute('fixture', fixtureRegistry)
    if (!homeRoute) throw new Error('Fixture home page was not registered.')

    const router = createRouter({
      history: createMemoryHistory('/new/'),
      routes: [
        {
          path: '/',
          component: { template: '<router-view />' },
          children: [
            homeRoute,
            { path: 'events', name: 'events', component: { template: '<p>Events</p>' } },
          ],
        },
      ],
    })
    await router.push('/')
    await router.isReady()
    const { default: HomePage } = await fixtureLoader()
    const wrapper = mountWithDefaults(HomePage, { global: { plugins: [router] } })

    expect(homeRoute.meta?.titleKey).toBe('home.title')
    expect(wrapper.get('main h1').text()).toBe('Fixture home')
    expect(wrapper.get('a[href="/new/events"]').text()).toBe('Browse events')
    await wrapper.get('a').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('events')
  })

  it('returns no loader for an unregistered page', () => {
    expect(resolveHomePageLoader('missing')).toBeUndefined()
  })
})
