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
    alias: { '#q-app': '@quasar/app-vite' },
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
