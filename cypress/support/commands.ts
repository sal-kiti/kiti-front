import type { AxeResults, ElementContext, Result } from 'axe-core'

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      appVisit(path: string): Chainable<void>
      /** Fails the test on axe-core WCAG 2.x A/AA violations within `context` (default: the page). */
      checkAccessibility(context?: ElementContext): Chainable<void>
    }
  }

  interface Window {
    axe?: typeof import('axe-core')
  }
}

const wcagTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

function describeViolation(violation: Result) {
  const targets = violation.nodes.map((node) => node.target.join(' ')).join(', ')
  return `${violation.id} (${violation.impact ?? 'unknown'}): ${violation.help} [${targets}]`
}

Cypress.Commands.add('appVisit', (path: string) => {
  const base = (Cypress.expose('APP_PUBLIC_PATH') as string) || '/'
  const normalizedBase = base.endsWith('/') ? base.slice(0, -1) : base
  cy.visit(normalizedBase + (path.startsWith('/') ? path : '/' + path))
})

Cypress.Commands.add('checkAccessibility', (context?: ElementContext) => {
  // axe must run inside the application window. Inject the published file: the bundled module's
  // `axe.source` refers to the bundler's `exports` and fails in the page.
  cy.readFile('node_modules/axe-core/axe.min.js', { log: false })
    .then((source: string) => cy.window({ log: false }).then((win) => ({ source, win })))
    .then(({ source, win }) => {
      if (!win.axe) {
        const script = win.document.createElement('script')
        script.textContent = source
        win.document.head.appendChild(script)
      }
      return win.axe!.run(context ?? win.document, { runOnly: { type: 'tag', values: wcagTags } })
    })
    .then((results: AxeResults) => {
      const violations = results.violations.map(describeViolation)
      violations.forEach((violation) => Cypress.log({ name: 'a11y', message: violation }))
      expect(violations, 'accessibility violations').to.deep.equal([])
    })
})

export {}
