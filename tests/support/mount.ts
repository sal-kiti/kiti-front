import { mount, type MountingOptions } from '@vue/test-utils'
import type { Component } from 'vue'
import { i18nGlobalMocks } from './i18n'

type GenericMountingOptions = MountingOptions<Record<string, unknown>>

export function mountWithDefaults(component: Component, options: GenericMountingOptions = {}) {
  return mount(component, {
    ...options,
    global: {
      ...options.global,
      mocks: {
        ...i18nGlobalMocks,
        ...(options.global?.mocks ?? {}),
      },
      stubs: {
        ...(options.global?.stubs ?? {}),
      },
    },
  })
}
