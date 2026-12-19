import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { parseEnv } from 'node:util'

type Environment = Readonly<Record<string, string | undefined>>

/** The variable that names the env file, as dotenv and `dotenv/config` (used by Cypress) read it. */
export const envFileVariable = 'DOTENV_CONFIG_PATH'

/**
 * The env file that gives a build or dev server its defaults: the one named by `DOTENV_CONFIG_PATH`,
 * or `.env.development` and `.env.production` by mode.
 */
export function resolveEnvFile(environment: Environment, dev: boolean): string {
  return environment[envFileVariable] || (dev ? '.env.development' : '.env.production')
}

/**
 * Reads the env files that Quasar reads (`.env`, `.env.local` and the given file, in that order),
 * so that the config sees the values that the app gets. Environment variables override the files.
 * A missing `.env`, `.env.local` or mode file is skipped, but a file named by `DOTENV_CONFIG_PATH`
 * must exist, so that a mistyped name does not build with another configuration.
 */
export function loadBuildEnv(
  envFile: string,
  appDir: string,
  environment: Environment,
): Record<string, string> {
  const path = (file: string) => (isAbsolute(file) ? file : join(appDir, file))
  if (environment[envFileVariable] && !existsSync(path(envFile))) {
    throw new Error(`The env file "${envFile}" named by ${envFileVariable} does not exist.`)
  }
  const fileValues = ['.env', '.env.local', envFile]
    .map(path)
    .filter((file) => existsSync(file))
    .map((file) => parseEnv(readFileSync(file, 'utf8')))
  const overrides = Object.entries(environment).filter(
    (entry): entry is [string, string] => entry[1] !== undefined,
  )
  return Object.assign({}, ...fileValues, Object.fromEntries(overrides)) as Record<string, string>
}
