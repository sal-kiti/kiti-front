import { unauthenticatedUser } from '../../tests/fixtures/users'

const sjal = Cypress.expose('ORGANIZATION_PROFILE') === 'sjal' ? describe : describe.skip

sjal('SJAL navigation', () => {
  beforeEach(() => {
    cy.viewport(1200, 800)
    cy.intercept('GET', '**/api/**', { count: 0, results: [] })
    cy.intercept('GET', '**/api/users/current/', unauthenticatedUser).as('currentUser')
  })

  it('leaves the unused Records section out', () => {
    cy.appVisit('/')
    cy.wait('@currentUser')
    cy.get('nav').contains('Athletes').should('be.visible')
    cy.get('nav').contains('Records').should('not.exist')
    cy.get('a.header-logo').should('have.attr', 'href', 'https://www.sjal.fi/')

    cy.appVisit('/records')
    cy.contains('Page not found').should('be.visible')
    cy.checkAccessibility()
  })
})
