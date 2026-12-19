import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { loadBuildEnv, resolveEnvFile } from '@/build/env'

describe('build env files', () => {
  let appDir: string
  const write = (file: string, content: string) => writeFileSync(join(appDir, file), content)

  beforeEach(() => {
    appDir = mkdtempSync(join(tmpdir(), 'kiti-env-'))
  })
  afterEach(() => {
    rmSync(appDir, { recursive: true, force: true })
  })

  it('uses the mode file unless DOTENV_CONFIG_PATH names another', () => {
    expect(resolveEnvFile({}, true)).toBe('.env.development')
    expect(resolveEnvFile({}, false)).toBe('.env.production')
    expect(resolveEnvFile({ DOTENV_CONFIG_PATH: '' }, false)).toBe('.env.production')
    expect(resolveEnvFile({ DOTENV_CONFIG_PATH: '.env.sjal' }, false)).toBe('.env.sjal')
  })

  it('takes defaults from the named file and lets environment variables override them', () => {
    write('.env', 'VITE_APP_ADMIN_URL=/admin\nVITE_APP_PUBLIC_PATH=/base/\n')
    write('.env.sjal', 'VITE_APP_PUBLIC_PATH=/new/\nVITE_APP_ORGANIZATION_PROFILE=sjal\n')
    const environment = {
      DOTENV_CONFIG_PATH: '.env.sjal',
      VITE_APP_ORGANIZATION_PROFILE: 'sal',
      UNSET: undefined,
    }

    expect(loadBuildEnv('.env.sjal', appDir, environment)).toEqual({
      DOTENV_CONFIG_PATH: '.env.sjal',
      VITE_APP_ADMIN_URL: '/admin',
      VITE_APP_PUBLIC_PATH: '/new/',
      VITE_APP_ORGANIZATION_PROFILE: 'sal',
    })
  })

  it('reads an absolute env file path', () => {
    const file = join(appDir, 'deploy.env')
    writeFileSync(file, 'VITE_APP_PUBLIC_PATH=/deploy/\n')

    expect(loadBuildEnv(file, '/elsewhere', { DOTENV_CONFIG_PATH: file })).toEqual({
      DOTENV_CONFIG_PATH: file,
      VITE_APP_PUBLIC_PATH: '/deploy/',
    })
  })

  it('skips a missing mode file but rejects a missing named file', () => {
    expect(loadBuildEnv('.env.production', appDir, { VITE_APP_PUBLIC_PATH: '/' })).toEqual({
      VITE_APP_PUBLIC_PATH: '/',
    })
    expect(() =>
      loadBuildEnv('.env.missing', appDir, { DOTENV_CONFIG_PATH: '.env.missing' }),
    ).toThrow('The env file ".env.missing" named by DOTENV_CONFIG_PATH does not exist.')
  })
})
