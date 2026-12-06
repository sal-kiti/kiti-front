import { fakeCompetition } from '../../tests/fixtures/competitions'
import { staffUser } from '../../tests/fixtures/users'

describe('Result import details', () => {
  it('displays team members and imported fields for a failed team row', () => {
    cy.intercept('GET', '**/api/users/current/', staffUser)
    cy.intercept('GET', '**/api/competitions/1/', {
      ...fakeCompetition,
      permissions: { update: true },
    })
    cy.intercept('GET', '**/api/categories/?*', {
      count: 1,
      results: [{ id: 5, abbreviation: 'Team', team: true }],
    })
    cy.intercept('GET', '**/api/competitionresulttypes/?*', { count: 0, results: [] })
    cy.intercept('GET', '**/api/organizations/?*', {
      count: 1,
      results: [{ id: 1, abbreviation: 'ABC', name: 'Example', external: false }],
    })
    cy.intercept('GET', '**/api/results/?*', { count: 0, results: [] })
    cy.intercept('GET', '**/api/athletes/?*', (request) => {
      request.reply({
        count: request.query.sport_id === '123' ? 1 : 0,
        results:
          request.query.sport_id === '123'
            ? [{ id: 4, sport_id: '123', first_name: 'Ada', last_name: 'Example', info: [] }]
            : [],
      })
    })
    cy.viewport(390, 844)
    cy.appVisit('/competitions/1/import')
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.get('input[type="file"]').selectFile(
      {
        contents: Cypress.Buffer.from(
          'category,team_name,team_members,organization,result,part-1\nTeam,Example team,123&456,ABC,90,9.5',
        ),
        fileName: 'teams.csv',
        mimeType: 'text/csv',
      },
      { force: true },
    )
    cy.contains('button', 'Import').click()
    cy.get('.import-results tbody tr')
      .should('contain', 'Failed')
      .and('contain', 'Example team')
      .and('contain', 'Ada Example')
      .and('contain', '456')
    cy.get('.import-results tbody tr').click()
    cy.get('[role="dialog"]')
      .should('contain', '123&456')
      .and('contain', 'part-1')
      .and('contain', '9.5')
    cy.get('[role="dialog"]').contains('button', 'Close').click()
    cy.get('[role="dialog"]').should('not.exist')
  })
})
