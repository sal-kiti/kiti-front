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
    cy.title().should('eq', 'Events | Kiti')
    cy.get('input[aria-label="Search"]').should('exist')
    cy.get('[role="switch"][aria-label="Dark mode"]').click()
    cy.contains('a', 'Test Event').should('have.css', 'text-decoration-line', 'underline')
    cy.contains('a', 'Test Event').then(($link) => {
      expect($link.css('color')).to.equal($link.parent().css('color'))
    })
    cy.contains('a', 'Test Event').focus()
    cy.press(Cypress.Keyboard.Keys.ENTER)
    cy.wait('@event')
    cy.location('pathname').should(
      'eq',
      `${String(Cypress.expose('APP_PUBLIC_PATH')).replace(/\/$/, '')}/events/42`,
    )
    cy.get('h1').should('have.text', 'Test Event')
    cy.title().should('eq', 'Event | Kiti')
    cy.contains('Test Location').should('be.visible')
    cy.contains('10m competition').should('be.visible')
  })

  it('names edit controls and exposes safety plan status', () => {
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: true }).as('signedInUser')
    cy.intercept('GET', '**/api/events/42/', { ...fakeEvent, safety_plan: true }).as('event')
    cy.appVisit('/events/42')
    cy.wait(['@signedInUser', '@event'])
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.get('[role="switch"][aria-label="Approved"]').should('exist')
    cy.get('[role="switch"][aria-label="Published"]').should('exist')
    cy.get('[role="switch"][aria-label="Locked"]').should('exist')
    cy.contains('.info-title', 'Safety plan').parent().should('contain.text', 'Yes')
  })

  it('shows an error when the event list cannot be loaded', () => {
    cy.intercept('GET', '**/api/events/?*', { statusCode: 500, body: {} }).as('events')
    cy.appVisit('/events')
    cy.wait(['@currentUser', '@events'])
    cy.contains('Failed to load data').should('be.visible')
  })

  it('updates the page title when the language changes', () => {
    cy.intercept('GET', '**/api/events/?*', {
      count: 0,
      next: null,
      previous: null,
      results: [],
    }).as('events')
    cy.appVisit('/events')
    cy.wait(['@currentUser', '@events'])
    cy.get('.q-btn').contains('fi').click()
    cy.title().should('eq', 'Tapahtumat | Kiti')
  })
})
