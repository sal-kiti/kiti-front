import { fakeCompetition } from '../../tests/fixtures/competitions'
import { staffUser } from '../../tests/fixtures/users'

describe('Result editing', () => {
  it('keeps edits after a denied update and saves successfully on retry', () => {
    const result = {
      id: 10,
      competition: 1,
      category: 2,
      athlete: 4,
      team_members: [],
      first_name: 'Ada',
      last_name: 'Example',
      organization: 3,
      result: '90',
      decimals: 0,
      result_code: '',
      position: 1,
      position_pre: null,
      approved: false,
      public: true,
      info: '',
      team: false,
      partial: [],
      permissions: { update: true },
    }

    cy.intercept('GET', '**/api/users/current/', staffUser).as('user')
    cy.intercept('GET', '**/api/results/10/', result).as('result')
    cy.intercept('GET', '**/api/competitions/1/', {
      ...fakeCompetition,
      permissions: { update: true },
    }).as('competition')
    cy.intercept('GET', '**/api/competitionresulttypes/?*', {
      count: 0,
      results: [],
    }).as('resultTypes')
    cy.setCookie('editMode', 'true')
    cy.appVisit('/results/10/edit')
    cy.wait(['@user', '@result', '@competition', '@resultTypes'], { requestTimeout: 20000 })
    cy.contains('.q-field__label', 'Result').closest('.q-field').find('input').clear().type('95')

    cy.intercept('PUT', '**/api/results/10/', { statusCode: 403 }).as('denied')
    cy.contains('button', 'Save result').click()
    cy.wait('@denied')
    cy.get('[role="alert"]').should(
      'contain.text',
      'Could not save this result. Check the fields and try again.',
    )
    cy.contains('.q-field__label', 'Result')
      .closest('.q-field')
      .find('input')
      .should('have.value', '95')

    cy.intercept('PUT', '**/api/results/10/', (request) => {
      expect(request.body.result).to.equal('95')
      request.reply({ ...result, ...request.body })
    }).as('retryUpdate')
    cy.contains('button', 'Save result').click()
    cy.wait('@retryUpdate')
    cy.location('pathname').should(
      'eq',
      `${String(Cypress.expose('APP_PUBLIC_PATH')).replace(/\/$/, '')}/competitions/1`,
    )
  })
})
