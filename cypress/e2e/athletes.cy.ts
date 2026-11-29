import { fakeCompetition } from '../../tests/fixtures/competitions'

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
  })

  it('shows the athlete page on a wide viewport', () => {
    cy.viewport(1280, 800)
    cy.appVisit('/athletes/7')
    cy.wait(['@athlete', '@results'])
    cy.contains('h2', 'Personal bests').should('be.visible')
    cy.contains('td', '598').should('be.visible')
  })
})
