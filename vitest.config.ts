import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { quasar, transformAssetUrls } from '@quasar/vite-plugin'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [
    // @ts-expect-error - Ignore vitest version mismatch.
    vue({
      template: { transformAssetUrls },
    }),
    // @ts-expect-error - Ignore vitest version mismatch.
    quasar({
      sassVariables: 'src/css/quasar.variables.scss',
    }),
    // @ts-expect-error - Ignore vitest version mismatch.
    tsconfigPaths(),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './vitest.setup.ts',
    coverage: {
      reporter: ['text', 'lcov'],
    },
  },
})
