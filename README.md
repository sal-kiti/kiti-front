# Kiti (kiti-front)

Sport results and statistics frontend.

## Continuous integration

GitHub Actions runs linting, type checking, Vitest with coverage, a production build, and Cypress
on pushes and pull requests.

Run locally:

- `npm run check`
- `npm run test:coverage`
- `npm run build`
- `npm run test:e2e`

Coverage is written to `coverage/lcov.info`.

### SonarQube Cloud

1. Import the repository and select CI-based analysis.
2. Set `SONAR_PROJECT_KEY` and `SONAR_ORGANIZATION`; add `SONAR_TOKEN` as a repository secret.
3. Require **Checks and coverage** and both **Cypress** jobs in branch protection rules.
