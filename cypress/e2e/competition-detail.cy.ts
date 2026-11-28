import { fakeCompetition } from '../../tests/fixtures/competitions'
import { authenticatedUser, staffUser } from '../../tests/fixtures/users'

describe('Competition detail status', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/competitions/1/', {
      ...fakeCompetition,
      locked: true,
      approved: false,
      public: true,
      trial: false,
    }).as('competition')
  })

  it('shows read-only statuses to staff at narrow and wide viewport sizes', () => {
    cy.intercept('GET', '**/api/users/current/', staffUser).as('user')
    cy.viewport(320, 800)
    cy.appVisit('/competitions/1')
    cy.wait(['@user', '@competition'], { requestTimeout: 20000 })
    for (const width of [320, 1200]) {
      cy.viewport(width, 800)
      cy.get('.competition-details').within(() => {
        cy.contains('dt', 'Locked').next('dd').should('have.text', 'Locked')
        cy.contains('dt', 'Approved').next('dd').should('have.text', 'No')
        cy.contains('dt', 'Visibility').next('dd').should('have.text', 'Public')
        cy.contains('dt', 'Trial competition').next('dd').should('have.text', 'No')
      })
      cy.document()
        .its('documentElement')
        .should(($html) => {
          expect($html.scrollWidth).to.be.at.most($html.clientWidth)
        })
    }
  })

  it('shows manager status but not trial information, and hides both for ordinary users', () => {
    cy.intercept('GET', '**/api/users/current/', {
      ...authenticatedUser,
      sport_manager: [fakeCompetition.type_info.sport],
    }).as('user')
    cy.appVisit('/competitions/1')
    cy.wait(['@user', '@competition'], { requestTimeout: 20000 })
    cy.get('.competition-details').contains('dt', 'Locked').should('be.visible')
    cy.get('.competition-details').contains('dt', 'Trial competition').should('not.exist')
    cy.intercept('GET', '**/api/users/current/', authenticatedUser).as('ordinaryUser')
    cy.reload()
    cy.wait(['@ordinaryUser', '@competition'], { requestTimeout: 20000 })
    cy.get('.competition-details').contains('dt', 'Locked').should('not.exist')
    cy.get('.competition-details').contains('dt', 'Trial competition').should('not.exist')
  })

  it('updates status and keeps the previous value when a subsequent update is denied', () => {
    const competition = {
      ...fakeCompetition,
      permissions: { update: true },
      locked: false,
      approved: false,
      public: false,
      trial: false,
    }
    cy.intercept('GET', '**/api/users/current/', staffUser).as('user')
    cy.intercept('GET', '**/api/competitions/1/', competition).as('competition')
    cy.intercept('PATCH', '**/api/competitions/1/', {
      ...competition,
      locked: true,
    }).as('update')
    cy.viewport(320, 800)
    cy.appVisit('/competitions/1')
    cy.wait(['@user', '@competition'], { requestTimeout: 20000 })
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.get('[role="switch"][aria-label="Locked"]').click()
    cy.wait('@update').its('request.body').should('deep.equal', { locked: true })
    cy.get('[role="switch"][aria-label="Locked"]').should('have.attr', 'aria-checked', 'true')
    cy.intercept('PATCH', '**/api/competitions/1/', { statusCode: 403 }).as('denied')
    cy.get('[role="switch"][aria-label="Approved"]').click()
    cy.wait('@denied').its('request.body').should('deep.equal', { approved: true })
    cy.get('[role="alert"]').should(
      'contain.text',
      'You do not have permission to update this competition.',
    )
    cy.get('[role="switch"][aria-label="Approved"]').should('have.attr', 'aria-checked', 'false')
    cy.document()
      .its('documentElement')
      .should(($html) => {
        expect($html.scrollWidth).to.be.at.most($html.clientWidth)
      })
  })

  it('keeps status read-only when the server does not grant update permission', () => {
    cy.intercept('GET', '**/api/users/current/', staffUser).as('user')
    cy.appVisit('/competitions/1')
    cy.wait(['@user', '@competition'], { requestTimeout: 20000 })
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.get('[role="switch"][aria-label="Locked"]').should('not.exist')
    cy.get('.competition-details').contains('dt', 'Locked').next('dd').should('have.text', 'Locked')
  })
})
