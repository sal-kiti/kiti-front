import { vi } from 'vitest'
import { defineComponent } from 'vue'
import type { FeatureContribution, FeatureRoute } from '@/features/registry'
import type { OrganizationProfile } from '@/organization/profile'
import salProfile from '@/organization/profiles/sal'

export function lazyPage(name = 'FixturePage') {
  return vi.fn<FeatureRoute['component']>(() =>
    Promise.resolve({ default: defineComponent({ name }) }),
  )
}

export function buildFeatureRoute(overrides: Partial<FeatureRoute> = {}): FeatureRoute {
  return { path: 'fixture', name: 'fixture', component: lazyPage(), meta: {}, ...overrides }
}

export function buildFeature(overrides: Partial<FeatureContribution> = {}): FeatureContribution {
  return { id: 'fixture', routes: [buildFeatureRoute()], ...overrides }
}

export function buildProfile(overrides: Partial<OrganizationProfile> = {}): OrganizationProfile {
  return { ...salProfile, ...overrides }
}
