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
        cy.contains('dt', 'Status').next('dd').should('have.text', 'Locked')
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
    cy.get('.competition-details').contains('dt', 'Status').should('be.visible')
    cy.get('.competition-details').contains('dt', 'Trial competition').should('not.exist')
    cy.intercept('GET', '**/api/users/current/', authenticatedUser).as('ordinaryUser')
    cy.reload()
    cy.wait(['@ordinaryUser', '@competition'], { requestTimeout: 20000 })
    cy.get('.competition-details').contains('dt', 'Status').should('not.exist')
    cy.get('.competition-details').contains('dt', 'Trial competition').should('not.exist')
  })
})
