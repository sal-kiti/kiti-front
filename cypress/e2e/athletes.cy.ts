import { fakeCompetition } from '../../tests/fixtures/competitions'
import { authenticatedUser, staffUser } from '../../tests/fixtures/users'

const athlete = {
  id: 7,
  first_name: 'Ada',
  last_name: 'Example',
  sport_id: '123',
  organization: 1,
  organization_info: { id: 1, name: 'Test Club', abbreviation: 'TC' },
  info: [{ id: 1, athlete: 7, sport: null, type: 'licence', value: 'Licence A' }],
}

describe('Athletes', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('user')
    cy.intercept('GET', '**/api/athletes/?*', {
      count: 1,
      page: 1,
      limit: 10,
      num_page: 1,
      results: [athlete],
    }).as('search')
    cy.intercept('GET', '**/api/athletes/7/', athlete).as('athlete')
    cy.intercept('GET', '**/api/resultlist/?*', [
      {
        id: 1,
        athlete,
        category: 'M',
        result: '598',
        decimals: 0,
        position: 1,
        approved: true,
        partial: [],
        record: [],
        competition: fakeCompetition,
      },
    ]).as('results')
  })

  it('searches athletes and opens an athlete on a mobile viewport', () => {
    cy.viewport(390, 844)
    cy.appVisit('/athletes')
    cy.get('input[type="text"]').type('ada')
    cy.contains('button', 'Search').click()
    cy.wait('@search').its('request.url').should('include', 'search=ada')
    cy.contains('table a', 'Example').click()
    cy.wait(['@athlete', '@results'])
    cy.get('h1').should('contain.text', 'Ada Example')
    cy.contains('Licence A').should('be.visible')
    cy.contains('table a', fakeCompetition.name).should('have.attr', 'href')
    cy.get('td.type-abbreviation').should('be.visible')
    cy.get('td.type-name').should('not.be.visible')
  })

  it('shows the athlete page on a wide viewport', () => {
    cy.viewport(1280, 800)
    cy.appVisit('/athletes/7')
    cy.wait(['@athlete', '@results'])
    cy.contains('h2', 'Personal bests').should('be.visible')
    cy.contains('td', '598').should('be.visible')
    cy.get('td.type-name').should('be.visible')
    cy.get('td.type-abbreviation').should('not.be.visible')
  })

  it('shows authorized event contacts and links on a mobile viewport', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', '**/api/users/current/', authenticatedUser)
    cy.intercept('GET', '**/api/eventcontacts/?*', {
      count: 2,
      results: [
        {
          id: 1,
          event: 42,
          event_info: { id: 42, name: 'Championship', date_start: '2025-05-01' },
          type: 'manager',
        },
        {
          id: 2,
          event: 43,
          event_info: { id: 43, name: 'Annual event', date_start: '2024-05-01' },
          type: 'contact',
        },
      ],
    }).as('contacts')
    cy.appVisit('/athletes/7')
    cy.wait('@contacts').its('request.url').should('include', 'athlete=7')
    cy.contains('a', 'Championship')
      .should('be.visible')
      .and('have.attr', 'href')
      .and('include', '/events/42')
    cy.contains('td', 'Competition manager').should('be.visible')
    cy.get('#athlete-contacts-heading')
      .parent()
      .within(() => {
        cy.get('th[aria-sort="descending"]').should('contain.text', 'Date')
        cy.contains('th button', 'Event').focus().type('{enter}')
        cy.get('th[aria-sort="ascending"]').should('contain.text', 'Event')
        cy.get('tbody tr').first().should('contain.text', 'Annual event')
      })
  })

  it('shows backend admin links to staff in edit mode on search and profile', () => {
    cy.intercept('GET', '**/api/users/current/', staffUser).as('staff')
    cy.intercept('GET', '**/api/eventcontacts/?*', { count: 0, results: [] })
    cy.appVisit('/athletes?search=ada&load=1')
    cy.wait(['@staff', '@search'])
    cy.get('a[aria-label="Admin: Ada Example"]').should('not.exist')
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.get('a[aria-label="Admin: Ada Example"]').should(
      'have.attr',
      'href',
      'http://localhost:8000/admin/results/athlete/7/change/',
    )
    cy.contains('table a', 'Ada Example').click()
    cy.wait('@athlete')
    cy.get('a[aria-label="Admin: Ada Example"]').should(
      'have.attr',
      'href',
      'http://localhost:8000/admin/results/athlete/7/change/',
    )
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.get('a[aria-label="Admin: Ada Example"]').should('not.exist')
  })
})
