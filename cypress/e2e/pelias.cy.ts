import { fakeCompetition } from '../../tests/fixtures/competitions'
import { staffUser } from '../../tests/fixtures/users'

describe('Pelias result import', () => {
  it('previews results against an existing Kiti competition without creating records', () => {
    const pelias = String(Cypress.expose('PELIAS_API_URL')).replace(/\/+$/, '')
    cy.intercept('GET', '**/api/users/current/', staffUser)
    cy.intercept('GET', `${pelias}/competitions/*`, {
      headers: { 'access-control-allow-origin': '*' },
      body: {
        data: [
          {
            id: 1,
            name: 'Match',
            location: 'Helsinki',
            enddate: '2025-01-02',
            club_shortname: 'ABC',
            discipline_id: 2,
          },
        ],
      },
    }).as('peliasCompetitions')
    cy.intercept('GET', `${pelias}/competition_divisions/1`, {
      headers: { 'access-control-allow-origin': '*' },
      body: { data: [{ id: 4, name: 'Open' }] },
    })
    cy.intercept('GET', `${pelias}/discipline/2`, {
      headers: { 'access-control-allow-origin': '*' },
      body: { data: { id: 2, name: 'IPSC' } },
    })
    cy.intercept('GET', `${pelias}/competition_division_matchscores/1/4`, {
      headers: { 'access-control-allow-origin': '*' },
      body: {
        data: [
          {
            category_name: 'Lady',
            member_firstname: 'Ada',
            member_lastname: 'Example',
            member_sportti_id: 123,
            percentage: '90',
            rank: 1,
            region: 'FIN',
            club_shortname: 'ABC',
          },
        ],
      },
    })
    cy.intercept('GET', '**/api/competitionlevels/?*', {
      count: 1,
      results: [{ id: 5, name: 'National' }],
    })
    cy.intercept('GET', '**/api/competitiontypes/?*', {
      count: 1,
      results: [{ id: 6, name: 'IPSC Open' }],
    })
    cy.intercept('GET', '**/api/events/?*', {
      count: 1,
      results: [
        {
          id: 8,
          date_start: '2025-01-02',
          date_end: '2025-01-02',
          name: 'Match',
          location: 'Helsinki',
          organization: 1,
          permissions: { update: true },
        },
      ],
    })
    cy.intercept(
      { method: 'GET', pathname: '/api/competitions/', query: { event: '8' } },
      {
        count: 1,
        results: [{ id: 1, level: 5 }],
      },
    )
    cy.intercept('GET', '**/api/competitions/1/', {
      ...fakeCompetition,
      permissions: { update: true },
    })
    cy.intercept('GET', '**/api/categories/?*', {
      count: 2,
      results: [
        { id: 2, abbreviation: 'L', team: false },
        { id: 3, abbreviation: 'Y', team: false },
      ],
    })
    cy.intercept('GET', '**/api/competitionresulttypes/?*', { count: 0, results: [] })
    cy.intercept('GET', '**/api/organizations/?*', {
      count: 1,
      results: [{ id: 1, abbreviation: 'ABC', name: 'Example', external: false }],
    })
    cy.intercept('GET', '**/api/results/?*', { count: 0, results: [] })
    cy.intercept('GET', '**/api/athletes/?*', {
      count: 1,
      results: [
        {
          id: 4,
          sport_id: '123',
          first_name: 'Ada',
          last_name: 'Example',
          organization: 1,
          additional_organizations: [],
          info: [],
        },
      ],
    })
    cy.intercept('POST', '**/api/results/', (request) => {
      expect(request.body.dry_run).to.equal(true)
      request.reply({ id: 1, ...request.body })
    }).as('preview')
    cy.viewport(390, 844)
    cy.appVisit('/pelias/import')
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.contains('button', 'Load competitions').click()
    cy.wait('@peliasCompetitions')
    cy.get('#pelias-competition').select('1')
    cy.get('#pelias-division').select('Open')
    cy.get('#pelias-level').select('National')
    cy.contains('button', 'Prepare result import').click()
    cy.contains('button', 'Import').click()
    cy.wait('@preview')
    cy.contains('Previewed').should('be.visible')
    cy.get('.import-results tbody tr').click()
    cy.get('[role="dialog"]').should('contain', 'first_name').and('contain', 'Ada')
    cy.get('[role="dialog"]').contains('button', 'Close').click()
    cy.get('.import-results tbody button').focus().type('{enter}')
    cy.get('[role="dialog"]').should('contain', 'sport_id').and('contain', '123')
    cy.get('body').type('{esc}')
    cy.get('[role="dialog"]').should('not.exist')
  })
})
