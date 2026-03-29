import type { QuasarPluginOptions } from 'quasar'
// @ts-expect-error  - Workaround for quasar vitest plugin use.
import { installQuasarPlugin as installQuasarPluginImpl } from '@quasar/quasar-app-extension-testing-unit-vitest/dist/install-quasar-plugin.js'

export function installQuasarPlugin(options?: Partial<QuasarPluginOptions>) {
  return installQuasarPluginImpl(options)
}
