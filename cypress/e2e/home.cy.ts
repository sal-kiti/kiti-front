import { authenticatedUser } from '../../tests/fixtures/users'

describe('Home page', () => {
  it('shows translated sections and the events link at a narrow viewport', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('user')
    cy.appVisit('/')
    cy.wait('@user')

    cy.title().should('eq', 'Home | Kiti')
    cy.get('h1').should('contain.text', 'Competition and statistics service Kiti')
    cy.get('main section').should('have.length', 5)
    cy.contains('main a', 'Go to records').should('be.visible')
    cy.contains('main section', 'Service reference information').should('not.exist')
    cy.contains('a', 'Go to events').should(
      'have.attr',
      'href',
      `${String(Cypress.expose('APP_PUBLIC_PATH')).replace(/\/$/, '')}/events`,
    )
  })

  it('navigates from home to events using the keyboard', () => {
    cy.viewport(1200, 800)
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('user')
    cy.intercept('GET', '**/api/events/?*', {
      count: 0,
      next: null,
      previous: null,
      results: [],
    }).as('events')
    cy.appVisit('/')
    cy.wait('@user')
    cy.contains('a', 'Go to events').focus()
    cy.press(Cypress.Keyboard.Keys.ENTER)
    cy.wait('@events')
    cy.location('pathname').should(
      'eq',
      `${String(Cypress.expose('APP_PUBLIC_PATH')).replace(/\/$/, '')}/events`,
    )
  })

  it('shows the information section and switches language', () => {
    cy.viewport(1200, 800)
    cy.intercept('GET', '**/api/users/current/', authenticatedUser).as('user')
    cy.appVisit('/')
    cy.wait('@user')
    cy.get('main section').should('have.length', 6)
    cy.contains('main section', 'Service reference information').should('be.visible')

    cy.get('.q-toolbar .q-btn').contains('fi').click()
    cy.title().should('eq', 'Etusivu | Kiti')
    cy.get('h1').should('contain.text', 'Kilpailu- ja tilastopalvelu Kiti')
    cy.contains('a', 'Siirry tapahtumiin').should('be.visible')
    cy.contains('main section', 'Palvelun määritykset').should('be.visible')
  })
})
