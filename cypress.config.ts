import 'dotenv/config'
import { defineConfig } from 'cypress'
import { loadEnv } from 'vite'

const publicPath = process.env.VITE_APP_PUBLIC_PATH || '/'
const peliasApiUrl = loadEnv('development', process.cwd(), '').VITE_APP_PELIAS_API_URL

export default defineConfig({
  expose: {
    APP_PUBLIC_PATH: publicPath,
    PELIAS_API_URL: peliasApiUrl,
    ORGANIZATION_PROFILE: process.env.VITE_APP_ORGANIZATION_PROFILE || 'sal',
  },
  e2e: {
    baseUrl: 'http://localhost:9000',
    supportFile: 'cypress/support/e2e.ts',
    excludeSpecPattern:
      process.env.VITE_APP_ENABLE_TEST_PROFILE === 'true' ? [] : ['cypress/e2e/profile.cy.ts'],
  },
})
