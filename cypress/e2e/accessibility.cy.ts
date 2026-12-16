import { authenticatedUser, unauthenticatedUser } from '../../tests/fixtures/users'

const sal = Cypress.expose('ORGANIZATION_PROFILE') === 'sal' ? describe : describe.skip

const emptyPage = { count: 0, next: null, previous: null, results: [] }

const publicPages = ['/', '/events', '/competitions', '/statistics', '/records', '/athletes']
const authenticatedPages = ['/info', '/info/sports', '/info/organizations', '/events/create']

sal('Automated accessibility checks', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/**', emptyPage)
  })

  for (const path of publicPages) {
    it(`has no WCAG A/AA violations on ${path} in light and dark mode`, () => {
      cy.intercept('GET', '**/api/users/current/', unauthenticatedUser).as('user')
      cy.appVisit(path)
      cy.wait('@user')
      cy.get('main h1').should('be.visible')
      cy.checkAccessibility()
      cy.get('[role="switch"][aria-label="Dark mode"]').click()
      cy.get('body').should('have.class', 'body--dark')
      cy.checkAccessibility()
    })
  }

  for (const path of authenticatedPages) {
    it(`has no WCAG A/AA violations on ${path} for an authenticated user`, () => {
      cy.intercept('GET', '**/api/users/current/', authenticatedUser).as('user')
      cy.appVisit(path)
      cy.wait('@user')
      cy.get('main h1').should('be.visible')
      cy.checkAccessibility()
    })
  }

  it('has no violations in the mobile navigation and Finnish layout', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', '**/api/users/current/', unauthenticatedUser).as('user')
    cy.appVisit('/')
    cy.wait('@user')
    cy.get('nav').contains('Menu').click()
    cy.get('.q-menu [aria-label="FI Suomi"]').click()
    cy.get('html').should('have.attr', 'lang', 'fi')
    cy.checkAccessibility()
  })

  it('has no violations on the not-found page', () => {
    cy.intercept('GET', '**/api/users/current/', unauthenticatedUser).as('user')
    cy.appVisit('/missing-page')
    cy.wait('@user')
    cy.contains('h1', '404').should('be.visible')
    cy.checkAccessibility()
  })
})
