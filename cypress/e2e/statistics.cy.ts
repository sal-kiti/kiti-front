import { fakeCompetition } from '../../tests/fixtures/competitions'

const athlete = {
  id: 1,
  first_name: 'Ada',
  last_name: 'Example',
  organization_info: { abbreviation: 'ABC' },
}

describe('Statistics search', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('user')
    cy.intercept('GET', '**/api/sports/?*', {
      count: 1,
      results: [{ id: 1, name: 'Shooting' }],
    }).as('sports')
    cy.intercept('GET', '**/api/competitionlevels/?*', {
      count: 1,
      results: [{ id: 2, name: 'Open' }],
    }).as('levels')
    cy.intercept('GET', '**/api/categories/?*', {
      count: 1,
      results: [{ id: 4, name: 'Women' }],
    }).as('categories')
    cy.intercept('GET', '**/api/competitiontypes/?*', {
      count: 1,
      results: [{ id: 3, name: 'Rifle' }],
    }).as('types')
    cy.intercept('GET', '**/api/resultlist/?*', {
      count: 1,
      page: 1,
      limit: 25,
      num_page: 1,
      results: [
        {
          id: 1,
          athlete,
          organization: 'ABC',
          category: 'W',
          result: '598',
          decimals: 0,
          competition: fakeCompetition,
        },
      ],
    }).as('results')
  })

  it('searches ranked results on a mobile viewport', () => {
    cy.viewport(390, 844)
    cy.appVisit('/statistics')
    cy.contains('button', 'Shooting').click()
    cy.get('#stats-category').select('Women')
    cy.contains('button', 'Search').click()
    cy.wait('@results').its('request.url').should('include', 'category=4').and('include', 'sport=1')
    cy.contains('Ada Example').should('be.visible')
    cy.url().should('include', 'load=1')
  })

  it('loads results from a link on a wide viewport', () => {
    cy.viewport(1280, 800)
    cy.appVisit('/statistics?sport=1&load=1')
    cy.wait('@results')
    cy.contains('table', 'Test competition')
    cy.contains('a', 'Test competition')
      .should('have.attr', 'href')
      .and('include', 'competitions/1')
  })
})
