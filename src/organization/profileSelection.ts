/** Profile modules selectable with `VITE_APP_ORGANIZATION_PROFILE`, relative to the project root. */
export const organizationProfileModules: Readonly<Record<string, string>> = Object.freeze({
  sal: 'src/organization/profiles/sal.ts',
  sjal: 'src/organization/profiles/sjal.ts',
})

/**
 * Test-only profiles, selectable with `VITE_APP_ENABLE_TEST_PROFILE=true` and never bundled into a
 * production build (see `testProfileBuildGuard`).
 */
export const testOrganizationProfileModules: Readonly<Record<string, string>> = Object.freeze({
  'e2e-fixture': 'src/organization/testing/e2eFixtureProfile.ts',
})

export type OrganizationProfileSelectionOptions = Readonly<{ enableTestProfile: boolean }>

/**
 * Resolves the profile module bundled into a build. An unset selector means SAL; a malformed,
 * unknown or unavailable selector throws so that the build or dev server fails visibly instead of
 * shipping the wrong organization.
 */
export function resolveOrganizationProfileModule(
  selector: string | undefined,
  { enableTestProfile }: OrganizationProfileSelectionOptions,
): string {
  const profileId = selector ?? 'sal'
  if (!/^[a-z][a-z0-9-]*$/.test(profileId)) {
    throw new Error(`Malformed organization profile "${profileId}".`)
  }

  const testModule = enableTestProfile ? testOrganizationProfileModules[profileId] : undefined
  const module = organizationProfileModules[profileId] ?? testModule
  if (!module) {
    throw new Error(
      `Unknown organization profile "${profileId}". Registered profiles: ${Object.keys(organizationProfileModules).join(', ')}.`,
    )
  }
  return module
}

/**
 * Refuses to bundle a test-only profile into a production build. The check runs in Vite rather than
 * in the Quasar configuration because `quasar prepare`, which generates types, reads the
 * configuration with a production context but does not run Vite.
 */
export function testProfileBuildGuard(profileModule: string): {
  name: string
  configResolved(config: Readonly<{ command: 'build' | 'serve' }>): void
} {
  return {
    name: 'kiti:test-profile-build-guard',
    configResolved({ command }) {
      if (
        command === 'build' &&
        Object.values(testOrganizationProfileModules).includes(profileModule)
      ) {
        throw new Error(`The test-only profile "${profileModule}" cannot be built for production.`)
      }
    },
  }
}
