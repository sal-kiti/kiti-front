import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { quasar, transformAssetUrls } from '@quasar/vite-plugin'

export default defineConfig({
  plugins: [
    vue({
      template: { transformAssetUrls },
    }),
    quasar({
      sassVariables: 'src/css/quasar.variables.scss',
    }),
  ],
  resolve: {
    alias: {
      '#q-app': '@quasar/app-vite',
      '#organization-profile': fileURLToPath(
        new URL('./src/organization/profiles/sal.ts', import.meta.url),
      ),
    },
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './vitest.setup.ts',
    coverage: {
      include: ['src/**/*.{ts,vue}'],
      exclude: [
        'src/services/kiti/schema.ts',
        'src/services/kiti/divariSchema.ts',
        'src/**/*.d.ts',
      ],
      reporter: ['text', 'lcov'],
    },
  },
})
