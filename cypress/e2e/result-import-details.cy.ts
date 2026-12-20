import { fakeCompetition } from '../../tests/fixtures/competitions'
import { staffUser } from '../../tests/fixtures/users'

describe('Result import details', () => {
  it('allows selecting preview for file imports and sends a dry run', () => {
    cy.intercept('GET', '**/api/users/current/', staffUser)
    cy.intercept('GET', '**/api/competitions/1/', {
      ...fakeCompetition,
      permissions: { update: true },
    })
    cy.intercept('GET', '**/api/categories/?*', {
      count: 1,
      results: [{ id: 2, abbreviation: 'Senior', team: false }],
    })
    cy.intercept('GET', '**/api/competitionresulttypes/?*', { count: 0, results: [] })
    cy.intercept('GET', '**/api/organizations/?*', {
      count: 1,
      results: [{ id: 1, abbreviation: 'ABC', name: 'Example', external: false }],
    })
    cy.intercept('GET', '**/api/results/?*', { count: 0, results: [] })
    cy.intercept('GET', '**/api/athletes/?*', {
      count: 1,
      results: [{ id: 4, sport_id: '123', first_name: 'Ada', last_name: 'Example', info: [] }],
    })
    cy.intercept('POST', '**/api/results/', (request) => {
      expect(request.body.dry_run).to.equal(true)
      request.reply({ id: 1, ...request.body })
    }).as('preview')
    cy.appVisit('/competitions/1/import')
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.contains('[role="checkbox"]', 'Preview only; do not save results')
      .should('have.attr', 'aria-checked', 'false')
      .click()
      .should('have.attr', 'aria-checked', 'true')
    cy.get('input[type="file"]').selectFile(
      {
        contents: Cypress.Buffer.from('category,sport_id,organization,result\nSenior,123,ABC,90'),
        fileName: 'results.csv',
        mimeType: 'text/csv',
      },
      { force: true },
    )
    cy.contains('button', 'Import').click()
    cy.wait('@preview')
    cy.contains('Previewed').should('be.visible')
  })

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
    cy.get('.import-results tbody tr').focus().type('{enter}')
    cy.get('[role="dialog"]').should('contain', '123&456')
    cy.get('[role="dialog"]').contains('button', 'Close').click()
    cy.get('.import-results tbody tr').focus().type(' ')
    cy.get('[role="dialog"]').should('contain', '123&456')
    cy.get('[role="dialog"]').contains('button', 'Close').click()
    cy.get('.import-results tbody tr').click()
    cy.get('[role="dialog"]')
      .should('contain', '123&456')
      .and('contain', 'part-1')
      .and('contain', '9.5')
    cy.get('[role="dialog"]').contains('button', 'Close').click()
    cy.get('[role="dialog"]').should('not.exist')
    cy.get('[role="switch"][aria-label="Dark mode"]').click()
    cy.get('body').should('have.class', 'body--dark')
    cy.checkAccessibility('.import-results')
    cy.get('.import-results tbody tr').click()
    cy.get('[role="dialog"]').contains('button', 'Close').should('be.visible')
    cy.checkAccessibility('[role="dialog"]')
  })
})
