import { fakeEvent } from '../../tests/fixtures/events'

describe('Events', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('currentUser')
  })

  it('navigates from the event list to event details', () => {
    cy.intercept('GET', '**/api/events/?*', {
      count: 1,
      next: null,
      previous: null,
      results: [fakeEvent],
    }).as('events')
    cy.intercept('GET', '**/api/events/42/', fakeEvent).as('event')

    cy.appVisit('/events')
    cy.wait(['@currentUser', '@events'])
    cy.contains('Test Event').click()
    cy.wait('@event')
    cy.location('pathname').should(
      'eq',
      `${String(Cypress.expose('APP_PUBLIC_PATH')).replace(/\/$/, '')}/events/42`,
    )
    cy.get('h1').should('have.text', 'Test Event')
    cy.contains('Test Location').should('be.visible')
    cy.contains('10m competition').should('be.visible')
  })

  it('shows an error when the event list cannot be loaded', () => {
    cy.intercept('GET', '**/api/events/?*', { statusCode: 500, body: {} }).as('events')
    cy.appVisit('/events')
    cy.wait(['@currentUser', '@events'])
    cy.contains('Failed to load data').should('be.visible')
  })
})
