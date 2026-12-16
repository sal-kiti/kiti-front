import type { Interception } from 'cypress/types/net-stubbing'
import { authenticatedUser } from '../../tests/fixtures/users'

const sjal = Cypress.expose('ORGANIZATION_PROFILE') === 'sjal' ? describe : describe.skip

const competition = {
  id: 9,
  organization: 'Test club',
  date: '2025-03-01',
  permissions: { read: true, write: true },
}
const csv = [
  'athlete,bow,target,result',
  'Aino Archer,Tähtäin,40 cm,450',
  'Eino Archer,talja,60,800',
  'Toivo Archer,vaisto,60,500',
].join('\n')

sjal('Divari competition creation and import', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/**', { count: 0, results: [] })
    cy.intercept('GET', '**/api/users/current/', authenticatedUser)
    cy.intercept('GET', '**/api/organizations/**', {
      count: 1,
      next: null,
      results: [{ id: 1, name: 'Test club', abbreviation: 'TC' }],
    })
    cy.intercept('GET', '**/api/divari/competitions/9/', competition)
    cy.intercept('GET', '**/api/divari/seasons/**', {
      count: 1,
      next: null,
      results: [{ id: 3, name: 'Season', date_start: '2025-01-01', date_end: '2025-12-31' }],
    })
  })

  it('creates a competition, imports results and reports row and recalculation errors', () => {
    cy.intercept('POST', '**/api/divari/competitions/', competition).as('create')
    cy.intercept('POST', '**/api/divari/results/', (request) => {
      if (request.body.athlete === 'Toivo Archer') {
        request.reply(400, {
          non_field_errors: ['Cannot create a result more than one month in past.'],
        })
      } else {
        request.reply(201, { id: 21, ...request.body })
      }
    }).as('result')
    cy.intercept('POST', '**/api/divari/calculate', { statusCode: 500, body: {} }).as('calculate')

    cy.appVisit('/divari/competition/add')
    cy.contains('h1', 'Add Divari competition')
    cy.checkAccessibility()
    cy.get('[role="combobox"]').click()
    cy.contains('[role="option"]', 'Test club').click()
    cy.get('input[type="date"]').type('2025-03-01')
    cy.contains('button', 'Create competition').click()
    cy.wait('@create').its('request.body').should('deep.equal', {
      organization: 'Test club',
      date: '2025-03-01',
    })

    cy.location('pathname').should('match', /\/divari\/import\/9$/)
    cy.contains('h2', 'Test club: 2025-03-01')
    cy.get('input[type="file"]').selectFile(
      { contents: Cypress.Buffer.from(csv), fileName: 'divari.csv', mimeType: 'text/csv' },
      { force: true },
    )
    cy.contains('button', 'Import results').click()

    cy.wait('@calculate').its('request.body').should('deep.equal', { season: 3 })
    cy.get<Interception[]>('@result.all').then((calls) => {
      expect(calls.map((call) => call.request.body)).to.deep.equal([
        {
          competition: 9,
          athlete: 'Aino Archer',
          bow_type: 'recurve',
          target_type: '40',
          result: 450,
        },
        {
          competition: 9,
          athlete: 'Toivo Archer',
          bow_type: 'barebow',
          target_type: '60',
          result: 500,
        },
      ])
    })
    cy.get('output').should('contain', 'Saved 1 of 3 rows.')
    cy.contains('th[scope="col"]', 'Result').should('be.visible')
    cy.get('tbody tr').eq(1).should('contain', 'The result must be a whole number from 0 to 720.')
    cy.get('tbody tr')
      .eq(2)
      .should('contain', 'Failed')
      .and('contain', 'Cannot create a result more than one month in past.')
    cy.get('[role="alert"]').should(
      'contain',
      'The results were saved, but season results could not be recalculated.',
    )
    cy.checkAccessibility()

    cy.intercept('POST', '**/api/divari/calculate', { season: 3, calculated: 'true' }).as('retry')
    cy.contains('button', 'Recalculate').click()
    cy.wait('@retry')
    cy.get('output').should('contain', 'Season results recalculated.')
    cy.get('[role="alert"]').should('not.exist')
  })

  it('keeps the creation form when the backend denies access', () => {
    cy.intercept('POST', '**/api/divari/competitions/', { statusCode: 403, body: {} })
    cy.appVisit('/divari/competition/add')
    cy.get('[role="combobox"]').click()
    cy.contains('[role="option"]', 'Test club').click()
    cy.get('input[type="date"]').type('2025-03-01')
    cy.contains('button', 'Create competition').click()
    cy.get('[role="alert"]').should(
      'contain',
      'You do not have permission to create a Divari competition.',
    )
    cy.get('input[type="date"]').should('have.value', '2025-03-01')
    cy.checkAccessibility()
  })
})
