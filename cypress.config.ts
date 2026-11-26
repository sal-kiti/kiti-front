import 'dotenv/config'
import { defineConfig } from 'cypress'

const publicPath = process.env.VITE_APP_PUBLIC_PATH || '/'

export default defineConfig({
  expose: {
    APP_PUBLIC_PATH: publicPath,
  },
  e2e: {
    baseUrl: `http://localhost:9000${publicPath === '/' ? '' : publicPath}`,
    supportFile: 'cypress/support/e2e.ts',
  },
})
