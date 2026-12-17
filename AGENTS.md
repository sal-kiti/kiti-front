# AGENTS.md

## Project Context

- **This repository:** Vue 3, TypeScript, Quasar, Pinia, and Vue Router 5 frontend replacing the legacy frontend.
- **Backend, attached project (`sal-kiti`):** Existing Django application providing the REST API, authentication, models, and business logic.
- **Legacy frontend, attached project (`sal-kiti-front`):** Vue 2 application used as a functional reference during migration.

## Hard Boundaries

1. Do not modify the backend (`sal-kiti`) unless explicitly instructed in the current request.
2. Do not modify the legacy frontend (`sal-kiti-front`); use it only as a reference.
3. Never invent API endpoints, query parameters, response fields, or permission rules. Inspect the Django URLs, views, and serializers and the OpenAPI schema as needed.
4. Keep changes scoped to the requested feature or fix. Do not refactor unrelated pages, stores, or layouts.

## Current Frontend

- `src/router/routes.ts` defines the shared routes; `src/pages/` and `src/components/` contain their views. `src/layouts/MainLayout.vue` contains the shared navigation.
- Organization profiles live in `src/organization/profiles/` and are selected at build time by `VITE_APP_ORGANIZATION_PROFILE` (`src/organization/profileSelection.ts`); an unset selector means SAL, and only the selected profile is bundled. Organization-specific features are defined with `defineFeature` in `src/features/`, keep their translations in `src/i18n/features/`, and are enabled by listing them in a profile. Do not hard-code organization-specific behavior in shared pages or import profile-specific code from shared modules.
- `src/services/kiti/events.ts` and `src/services/kiti/users.ts` contain existing API calls; `src/stores/app.ts` holds shared user and edit-mode state. Extend these rather than duplicating their responsibilities.
- `src/boot/axios.ts` supplies the shared API client. `src/boot/auth.ts` loads the current user, and the login/logout pages redirect to the configured external authentication URL.
- `src/i18n/` contains English and Finnish messages. `src/boot/i18n.ts` configures language selection.
- `Kiti API.yaml` and `Divari API.yaml` are OpenAPI schemas. `src/services/kiti/schema.ts` and `src/services/kiti/divariSchema.ts` are generated from them by `npm run generate:api-types` and `npm run generate:divari-api-types`; do not edit or reformat them directly. Reuse their types, and verify that the schema matches the backend when relying on or changing an API contract.

## Architecture and Integration

- Use Vue 3 `<script setup lang="ts">` for new components. Do not introduce Options API, mixins, global event buses, or `Vue.prototype` patterns.
- Prefer Quasar components and directives over custom UI implementations. Use Pinia setup stores for shared state and local state or composables for component-specific behavior.
- When working with Quasar APIs or configuration, use the Quasar MCP documentation and API tools when available to check the installed versions. If unavailable, consult the installed package documentation or official Quasar documentation; do not block unrelated work on MCP setup.
- Follow existing route naming and use typed route parameters where applicable. Use the `@/` alias for imports from `src/` and Quasar's `#q-app` APIs for boot files and router setup.
- Use the shared Axios client for API requests. Preserve Django session credentials, CSRF handling, authentication redirects, and permission behavior; check both the backend and legacy frontend when behavior is unclear. Do not assume all authorization errors are handled globally.
- Handle DRF pagination, field naming, and validation responses consistently in the service layer without inventing fields or changing backend contracts.
- Preserve the configured deployment base path: Quasar uses `VITE_APP_PUBLIC_PATH` for the public and router base, and Cypress uses it through `cy.appVisit`. Verify navigation and assets under a non-root path when changes affect them.
- Add user-facing strings to both English and Finnish messages and preserve language-switching behavior. All messages live under `src/i18n/` (shared, `features/` and `profiles/`) because they are compiled at build time and the runtime message compiler is not bundled.

## Quality and Testing

- All user-facing functionality must conform to WCAG 2.2 level AA. Include keyboard and assistive-technology access, semantic structure and accessible names, sufficient contrast, responsive reflow, and accessible errors and status messages.
- Check accessibility for affected states and viewport sizes using automated checks where practical and manual keyboard and assistive-technology testing; automated checks alone do not establish WCAG conformance.
- In Cypress, call `cy.checkAccessibility()` (axe-core, WCAG 2.x A/AA rules) for new or changed pages and states, including error, empty and dark-mode states. Fix violations rather than disabling rules.
- For new or changed code, use strict types; do not introduce `any` or `@ts-ignore`. Reuse generated API types and type component props and emits. Keep templates declarative and follow the existing ESLint and Prettier configuration.
- New or changed data-fetching views and forms should provide appropriate loading, empty, and user-visible error states. Existing code may not yet meet every standard; do not use that as a reason to introduce more exceptions or perform unrelated cleanup.
- Add Vitest coverage for new behavior and regressions, including relevant error and permission cases. Use `vitest.setup.ts`, `tests/support/mount.ts`, and existing fixtures and helpers where appropriate.
- Maintain a passing SonarQube Cloud quality gate, including at least 80% coverage and at most 3% duplication on new code. Add meaningful tests rather than excluding application code to meet coverage; translation dictionaries are excluded only from duplication analysis.
- Use Cypress for end-to-end behavior. Use `cy.appVisit` for app paths and prefer controlled API responses when a live backend is not part of the test. Do not add tests to the legacy project.

## Code Documentation

- Keep documentation useful and concise. Prefer clear names and strict types over comments.
- Add comments only for non-obvious behavior, complex algorithms, or important integration constraints.
- Add short JSDoc comments to public composables, stores, and service functions when their purpose or edge cases are not apparent from their names and types.
- Document component props or emits only when their behavior or constraints are not apparent.
- Avoid comments that merely repeat code or duplicate generated API types and contracts.
- Keep README content short and concise: include only essential setup, commands, architecture, and workflow information.
- Use dedicated documentation for details that do not fit the README concisely, rather than implementation trivia.
- Keep documentation and i18n strings current when behavior or contracts change.

## Validation

- Always run local SonarQube analysis for changed files and fix the issues it reports in those files. Run it through the IDE's SonarQube for IDE integration (for example AgentBridge `run_sonarqube_analysis`); the "changed" scope covers only uncommitted files, and a full-project scan may time out. Ignore findings in the attached legacy project. Report if analysis cannot be run.
- Run focused tests for the change; use `npm test -- --run` for the full Vitest suite.
- Run `npm run test:coverage` when changing code or tests and ensure the SonarQube quality gate passes in CI.
- Run `npm run format` before committing. `npm run check` runs linting, the formatting check and type-checking, and CI fails on unformatted files. Generated API types are excluded in `.prettierignore`.
- Run the relevant end-to-end suite for end-to-end changes. Each starts the development server and runs Cypress headlessly in Chrome, which must be installed:
  - `npm run test:e2e` for the SAL profile. Set `VITE_APP_ORGANIZATION_PROFILE=sal` if your local environment selects another profile.
  - `npm run test:e2e:profile` for the test-only fixture profile.
  - `npm run test:e2e:sjal` for the SJAL profile.
  - CI runs each suite at `/` and `/new/`; set `VITE_APP_PUBLIC_PATH` to check a non-root path locally.
- Run `npm run build` when changes affect the build, routing, or app configuration. Report checks that could not be run.

## Commit Messages

- End AI-assisted commits with an `Assisted-by: <assistant name>` trailer without an email address, for example `Assisted-by: Claude Opus 5.5`. Do not add `Co-authored-by` trailers.

## Plans

- Working plans live in `.plans/`, which is gitignored. For multi-phase work, read the relevant plan first and record progress, results, and outstanding checks there.

## Migration Workflow

1. Inspect the relevant legacy implementation, Django URLs/views/serializers, and existing Vue 3 code before migrating behavior.
2. Plan substantial multi-file changes, then port the behavior faithfully using the current frontend architecture.
3. Verify the affected behavior and relevant checks above; report any unresolved differences or blockers.
