declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      appVisit(path: string): Chainable<void>
    }
  }
}

Cypress.Commands.add('appVisit', (path: string) => {
  const base = (Cypress.expose('APP_PUBLIC_PATH') as string) || '/'
  const normalizedBase = base.endsWith('/') ? base.slice(0, -1) : base
  cy.visit(normalizedBase + (path.startsWith('/') ? path : '/' + path))
})

export {}
