# Kiti (kiti-front)

Sport results and statistics frontend.

Uses SAL Kiti (https://github.com/sal-kiti/sal-kiti) for the backend.

Built with Quasar (https://quasar.dev/) and Vue 3 (https://vuejs.org/).

## Background

This is a major rewrite of the original SAL Kiti frontend. Originally developed as an open-source
project for the Finnish Shooting Sport Federation (SAL), SAL Kiti is designed to be easily
adaptable for managing results and statistics across other sports.

This repository also serves as a real-world test case for large-scale agentic programming. The
rewrite migrates the stack from Vue 2, Bootstrap, and JavaScript to Vue 3, Vite, Quasar, and
TypeScript. With a complete OpenAPI 3 specification for the backend and the legacy frontend
serving as a reference, this project should provide an ideal environment for AI-driven development.

## Development

Install dependencies with `npm ci` and start the app with `npm run dev`. Development defaults
connect to Django at `http://localhost:8000`; authentication routes are proxied through the frontend
dev server so Django's root-relative `next` paths return to the SPA. Configure the API, admin, and
public paths in `.env.development` or `.env.production` (see `.env.example`). To use another env
file, name it in `DOTENV_CONFIG_PATH`, for example
`DOTENV_CONFIG_PATH=.env.local.sjal npm run build`; it replaces the mode's file, and environment
variables override its values. The dev server, build and Cypress all read it.
Set `VITE_APP_PELIAS_API_URL` to the Pelias API base URL to enable the Pelias results importer;
development defaults to the legacy Pelias service.
The login and logout paths must resolve to Django's `/auth/login/` and `/auth/logout/` routes.
The frontend sends a root-relative `next` path, which Django resolves on Django's origin; an
absolute frontend-origin `next` is rejected by Django by default. For post-login/logout navigation
to return to the SPA, route `VITE_APP_PUBLIC_PATH` to the frontend on Django's origin, or have
Django explicitly allow and serve the frontend return origin. A same-origin reverse proxy must
route those paths to the SPA, not Django's placeholder root page.

Set `VITE_APP_ORGANIZATION_PROFILE` to a registered organization profile when building the
frontend. It defaults to `sal` when unset; an unknown or malformed value fails the build and the
development server instead of silently using another organization's branding. Profile selection is
build-time configuration, so deployments need a separate build for each organization.
The `sal` profile enables Pohjolan malja, Pelias import and the SIUS result file format.
The `sjal` profile enables Divari, SJAL ranking views and division and gender filters in statistics,
with legacy-compatible branding, and hides the unused Records section. Its home page uses the SJAL rolling ranking API; the ranking
page also supports historical seasons.
Each profile is a module in `src/organization/profiles/`, registered in
`src/organization/profileSelection.ts` and bundled through the `#organization-profile` alias, so
other profiles' home pages, logos, features and feature translations are not part of the build.
Profiles provide branding, a home page, typed English and Finnish message overrides, their
enabled features and the shared sections they hide (`hiddenSections`; its route, menu item and
home page link). Features (`src/features/`) contribute lazily loaded routes, links (statistics page, main menu,
Info page), result import file formats and their own translations (`src/i18n/features/`).
Translations, including profile overrides (`src/i18n/profiles/`), are compiled at build time, so
the message compiler is not shipped: every message must live under `src/i18n/`. The main menu's pages and the enabled features' pages are
downloaded after the first page has rendered, unless the browser asks to save data.
For controlled browser tests only, `npm run test:e2e:profile` enables a separate fixture profile in
the development server. That profile is unavailable in production builds and must not be used for
deployment.

For rollout, build with the target profile and public path, verify its Cypress profile journey, then
deploy the frontend with its compatible backend. Roll back by redeploying the prior frontend build
and its matching configuration; do not change backend authorization as part of a frontend profile
rollback.

Run `npm run generate:api-types` after updating `Kiti API.yaml`.
`Divari API.yaml` is a Divari-only snapshot of the attached SJAL backend's OpenAPI schema;
after updating it, run `npm run generate:divari-api-types`. The `divari` feature is enabled only
in the SJAL profile and requires a backend that provides the Divari API.

## Continuous integration

GitHub Actions runs linting, a formatting check, type checking, Vitest with coverage, a production build, and Cypress
on pushes and pull requests.

Run locally:

- `npm run check`
- `npm run test:coverage`
- `npm run build`
- `npm run test:e2e`
- `npm run test:e2e:profile`
- `npm run test:e2e:sjal`

Coverage is written to `coverage/lcov.info`.
The end-to-end commands require Chrome. CI runs the SAL, test-only fixture and SJAL journeys at `/` and
`/new/`.

### SonarQube Cloud

1. Import the repository and select CI-based analysis; disable automatic analysis if enabled.
2. Set repository variables `SONAR_PROJECT_KEY` and `SONAR_ORGANIZATION`, and secret `SONAR_TOKEN`.
3. Require **Checks and coverage** and both **Cypress** jobs in branch protection rules.

Analysis runs on all branch pushes and same-repository pull requests. Fork pull requests skip
analysis; missing configuration fails trusted runs. CI waits for the quality gate, including
80% coverage and at most 3% duplication on new code.
