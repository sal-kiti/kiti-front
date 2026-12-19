import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import type * as QuasarModule from 'quasar'
import { buildGuestUser, buildUser } from '../fixtures/builders'
import type { UserInfo } from '@/stores/app'
import { mountWithDefaults } from '../support/mount'
import { languageSwitcherStub, routerLinkStub, routerViewStub } from '../support/quasar-stubs'
import type { FeatureContribution } from '@/features/registry'
import type { OptionalSection } from '@/organization/profile'
import { divariFeature } from '@/features/divari'

const {
  mockDark,
  mockDarkSet,
  mockCookiesGet,
  mockCookiesSet,
  mockAppStore,
  mockOrganizationProfile,
} = vi.hoisted(() => ({
  mockDark: { isActive: false },
  mockDarkSet: vi.fn(),
  mockCookiesGet: vi.fn(),
  mockCookiesSet: vi.fn(),
  mockOrganizationProfile: {
    features: [] as FeatureContribution[],
    hiddenSections: [] as OptionalSection[],
    branding: {
      nameKey: 'federation_name',
      logo: '/assets/logo.png' as string | null,
      logoAltTextKey: 'federation_name',
      destination: 'https://www.ampumaurheiluliitto.fi/' as string | undefined,
    },
  },
  mockAppStore: {
    user: {
      is_authenticated: false,
      is_staff: false,
      is_superuser: false,
      first_name: '',
      last_name: '',
      email: '',
      area_manager: [],
      sport_manager: [],
    } as UserInfo,
    editMode: false,
    userStatus: 'ready' as 'loading' | 'ready' | 'error',
    loadUserInfo: vi.fn(),
  },
}))

vi.mock('quasar', async () => {
  const actual = await vi.importActual<typeof QuasarModule>('quasar')

  return {
    ...actual,
    useQuasar: () => ({
      dark: {
        get isActive() {
          return mockDark.isActive
        },
        set: mockDarkSet,
      },
    }),
    Cookies: {
      get: mockCookiesGet,
      set: mockCookiesSet,
    },
  }
})

vi.mock('../../src/stores/app', () => ({
  useAppStore: () => mockAppStore,
}))

vi.mock('@/organization/active', () => ({
  getActiveOrganizationProfile: () => mockOrganizationProfile,
}))

import MainLayout from '../../src/layouts/MainLayout.vue'

function createTestRouter(base = '/') {
  return createRouter({
    history: createMemoryHistory(base),
    routes: [
      { path: '/', component: {} },
      { path: '/events', component: {}, meta: { titleKey: 'event.title', titleCount: 2 } },
      { path: '/events/:id', component: {}, meta: { titleKey: 'event.title' } },
      { path: '/:pathMatch(.*)*', component: {}, meta: { titleKey: 'error_404' } },
    ],
  })
}

function mountComponent(router = createTestRouter()) {
  return mountWithDefaults(MainLayout, {
    global: {
      plugins: [router],
      stubs: {
        'router-link': routerLinkStub,
        'router-view': routerViewStub,
        LanguageSwitcher: languageSwitcherStub,
      },
    },
  })
}

describe('MainLayout.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockOrganizationProfile.branding = {
      nameKey: 'federation_name',
      logo: '/assets/logo.png',
      logoAltTextKey: 'federation_name',
      destination: 'https://www.ampumaurheiluliitto.fi/',
    }
    mockOrganizationProfile.features = []
    mockOrganizationProfile.hiddenSections = []
    mockDark.isActive = false
    mockCookiesGet.mockReturnValue(undefined)
    mockAppStore.user = buildGuestUser()
    mockAppStore.editMode = false
    mockAppStore.userStatus = 'ready'
  })

  it('renders the external logo link, app title, and router view container', () => {
    const wrapper = mountComponent()

    expect(wrapper.findComponent({ name: 'QLayout' }).exists()).toBe(true)
    expect(wrapper.find('a[href="https://www.ampumaurheiluliitto.fi/"]').exists()).toBe(true)
    expect(wrapper.get('.header-logo img').attributes('src')).toContain('logo.png')
    expect(wrapper.get('.header-logo img').attributes('alt')).toBe('federation_name')
    expect(wrapper.find('[data-testid="router-link"]').attributes('href')).toBe('/')
    expect(wrapper.text()).toContain('Kiti')
    expect(wrapper.find('[data-testid="router-view"]').exists()).toBe(true)
  })

  it('uses fixture profile branding and renders a non-linked logo accessibly', () => {
    mockOrganizationProfile.branding = {
      nameKey: 'federation_name',
      logo: '/assets/fixture-logo.svg',
      logoAltTextKey: 'federation_name',
      destination: undefined,
    }
    const wrapper = mountComponent()

    expect(wrapper.get('.header-logo img').attributes('src')).toBe('/assets/fixture-logo.svg')
    expect(wrapper.get('.header-logo img').attributes('alt')).toBe('federation_name')
    expect(wrapper.find('.header-logo a').exists()).toBe(false)
  })

  it('renders the organization name without an empty logo link when no logo is configured', () => {
    mockOrganizationProfile.branding = {
      nameKey: 'federation_name',
      logo: null,
      logoAltTextKey: 'federation_name',
      destination: 'https://example.test/',
    }
    const wrapper = mountComponent()

    expect(wrapper.get('.header-logo').text()).toBe('federation_name')
    expect(wrapper.find('a[href="https://example.test/"]').exists()).toBe(false)
  })

  it('adds the navigation links of enabled features', () => {
    mockOrganizationProfile.features = [divariFeature]
    const wrapper = mountComponent()

    expect(wrapper.text()).toContain('divari.title')
  })

  it('renders all main navigation labels', () => {
    const wrapper = mountComponent()
    const text = wrapper.text()

    expect(text).toContain('Events')
    expect(text).toContain('Competitions')
    expect(text).toContain('Statistics')
    expect(text).toContain('Records')
    expect(text).toContain('Athletes')
    expect(text).not.toContain('Info')
    expect(wrapper.find('nav[aria-label="Main navigation"]').exists()).toBe(true)
    const buttons = wrapper.findAllComponents({ name: 'QBtn' })
    expect(buttons.some((button) => button.props('to') === '/events')).toBe(true)
    expect(buttons.some((button) => button.props('to') === '/competitions')).toBe(true)
    expect(buttons.some((button) => button.props('to') === '/statistics')).toBe(true)
    expect(buttons.some((button) => button.props('to') === '/athletes')).toBe(true)
    expect(buttons.some((button) => button.props('to') === '/records')).toBe(true)
    expect(buttons.some((button) => button.props('to') === '/info')).toBe(false)
    expect(buttons.filter((button) => button.props('disable'))).toHaveLength(0)
  })

  it('separates the header with a shadow only in light mode', () => {
    expect(mountComponent().findComponent({ name: 'QHeader' }).props('elevated')).toBe(true)

    mockDark.isActive = true
    expect(mountComponent().findComponent({ name: 'QHeader' }).props('elevated')).toBe(false)
  })

  it('leaves the sections that the profile hides out of the navigation', () => {
    mockOrganizationProfile.hiddenSections = ['records']
    const wrapper = mountComponent()
    const buttons = wrapper.findAllComponents({ name: 'QBtn' })

    expect(wrapper.text()).not.toContain('Records')
    expect(buttons.some((button) => button.props('to') === '/records')).toBe(false)
    expect(buttons.some((button) => button.props('to') === '/athletes')).toBe(true)
  })

  it('shows the Info navigation item to authenticated users', () => {
    mockAppStore.user = buildUser()
    const wrapper = mountComponent()
    const buttons = wrapper.findAllComponents({ name: 'QBtn' })

    expect(buttons.some((button) => button.props('to') === '/info')).toBe(true)
  })

  it('shows login actions and hides desktop logout when the user is not authenticated', () => {
    const wrapper = mountComponent()
    const text = wrapper.text()

    expect(text).toContain('Login')
    expect(text).not.toContain('Logout')
    expect(wrapper.findAllComponents({ name: 'QToggle' })).toHaveLength(1)
  })

  it('updates the login destination with the base-aware current route, query and fragment', async () => {
    const router = createTestRouter('/new/')
    await router.push('/events/42?tab=results#scores')
    const wrapper = mountComponent(router)
    const login = wrapper
      .findAllComponents({ name: 'QBtn' })
      .find((button) => button.text() === 'Login')

    expect(login?.props('to')).toEqual({
      path: '/login',
      query: { next: '/new/events/42?tab=results#scores' },
    })

    await router.push('/events')
    await wrapper.vm.$nextTick()
    expect(login?.props('to')).toEqual({
      path: '/login',
      query: { next: '/new/events' },
    })
    wrapper.unmount()
  })

  it('shows desktop logout when the user is authenticated', () => {
    mockAppStore.user = buildUser()

    const wrapper = mountComponent()
    const text = wrapper.text()

    expect(text).toContain('Logout')
    expect(wrapper.findAllComponents({ name: 'QToggle' })).toHaveLength(2)
  })

  it('gives the mode switches accessible names', () => {
    mockAppStore.user = buildUser()
    const wrapper = mountComponent()

    expect(
      wrapper.findAll('[role="switch"]').map((toggle) => toggle.attributes('aria-label')),
    ).toEqual(['dark_mode', 'edit_mode'])
  })

  it('provides a skip link that focuses the main content', async () => {
    const wrapper = mountComponent()
    document.body.appendChild(wrapper.element)
    await wrapper.find('a[href="#main-content"]').trigger('click')

    expect(document.activeElement?.id).toBe('main-content')
    wrapper.unmount()
  })

  it('updates the document title for the current route', async () => {
    const router = createTestRouter()
    await router.push('/')
    await router.isReady()
    const wrapper = mountComponent(router)
    expect(document.title).toBe('Kiti')

    await router.push('/events')
    await wrapper.vm.$nextTick()
    expect(document.title).toBe('Events | Kiti')

    await router.push('/events/42')
    await wrapper.vm.$nextTick()
    expect(document.title).toBe('Event | Kiti')

    await router.push('/unknown')
    await wrapper.vm.$nextTick()
    expect(document.title).toBe('error_404 | Kiti')
    wrapper.unmount()
  })

  it('shows an error and retries when the user could not be loaded', async () => {
    mockAppStore.userStatus = 'error'
    const wrapper = mountComponent()

    expect(wrapper.text()).toContain('error_user_loading')
    expect(wrapper.text()).not.toContain('Login')
    await wrapper.findComponent({ name: 'QBanner' }).find('button').trigger('click')
    expect(mockAppStore.loadUserInfo).toHaveBeenCalledOnce()
  })

  it('renders the toolbar language switcher placement', () => {
    const wrapper = mountComponent()
    const switchers = wrapper.findAll('[data-testid="language-switcher"]')

    expect(switchers).toHaveLength(1)
    expect(switchers[0]?.text()).toBe('gt-xs')
  })

  it('initializes dark mode from cookie when present', () => {
    mockCookiesGet.mockReturnValue('true')

    mountComponent()

    expect(mockDarkSet).toHaveBeenCalledWith(true)
  })
})
