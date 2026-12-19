import { staffUser, unauthenticatedUser } from '../../tests/fixtures/users'

const sjal = Cypress.expose('ORGANIZATION_PROFILE') === 'sjal' ? describe : describe.skip

sjal('SJAL statistics', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/**', { count: 0, results: [] })
    cy.intercept('GET', '**/api/users/current/', unauthenticatedUser)
    cy.intercept('GET', '**/api/sports/?*', { count: 1, results: [{ id: 1, name: 'Archery' }] })
    cy.intercept('GET', '**/api/divisions/?*', {
      count: 2,
      results: [
        { id: 1, name: 'Recurve', abbreviation: 'R' },
        { id: 2, name: 'Compound', abbreviation: 'T' },
      ],
    }).as('divisions')
    cy.intercept('GET', '**/api/categories/?*', {
      count: 2,
      results: [
        { id: 4, name: 'Recurve women', abbreviation: 'RW', division: 1 },
        { id: 5, name: 'Compound men', abbreviation: 'TM', division: 2 },
      ],
    })
    cy.intercept('GET', '**/api/resultlist/?*', { count: 0, page: 1, limit: 25, results: [] }).as(
      'results',
    )
  })

  it('filters categories and results by division', () => {
    cy.viewport(390, 844)
    cy.appVisit('/statistics')
    cy.wait('@divisions')
      .its('request.query')
      .should('deep.equal', { sport: '1', limit: '500', offset: '0' })
    cy.get('#stats-division option').should('have.length', 2)
    cy.checkAccessibility()
    cy.get('#stats-division').select(['Compound'])
    cy.get('#stats-category option').should('have.length', 1).and('have.text', 'Compound men')
    cy.contains('button', 'Search').click()
    cy.wait('@results').its('request.query').should('include', { sport: '1', division: '2' })
    cy.location('search').should('include', 'division=2')
    cy.get('[role="switch"][aria-label="Dark mode"]').click()
    cy.get('body').should('have.class', 'body--dark')
    cy.checkAccessibility()
  })

  it('filters results by gender among the extra fields', () => {
    cy.appVisit('/statistics')
    cy.wait('@divisions')
    cy.contains('button', 'Extra fields').click()
    cy.contains('.q-field', 'Gender').should('contain', 'All').click()
    cy.get('[role="listbox"]').should('be.visible')
    cy.checkAccessibility()
    cy.contains('[role="option"]', 'Women').click()
    cy.contains('button', 'Search').click()
    cy.wait('@results').its('request.query').should('include', { sport: '1', gender: 'W' })
    cy.location('search').should('include', 'gender=W')
    cy.contains('.q-field', 'Gender').should('contain', 'Women')
    cy.get('[role="switch"][aria-label="Dark mode"]').click()
    cy.checkAccessibility()
  })

  it('calls saved statistics qualifications', () => {
    cy.appVisit('/statistics')
    cy.contains('a.q-btn', 'Qualifications').click()
    cy.contains('h1', 'Qualifications').should('be.visible')
    cy.location('pathname').should('match', /\/statistics\/links$/)
  })

  it('starts a new qualification from a saved one without leaving terms out', () => {
    cy.intercept('GET', '**/api/users/current/', staffUser)
    cy.intercept('GET', '**/api/statisticslinks/?*', {
      count: 1,
      results: [
        {
          id: 1,
          group: 'Indoor',
          name: 'Compound women',
          link: '?fields!=partial&sport=1&category=5&division=2&limit=100&group_results=2&approved=1&gender=W',
          permissions: { update: true, write: true },
        },
      ],
    }).as('links')
    cy.appVisit('/statistics/links')
    cy.wait('@links')
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.get('button[aria-label="Use as base: Compound women"]').click()
    cy.get('[role="dialog"]').should('not.exist')
    cy.location('search').should('include', 'gender=W').and('include', 'division=2')
    cy.get('#stats-division').find('option:selected').should('have.text', 'Compound')
    cy.get('#stats-category').find('option:selected').should('have.text', 'Compound men')
    cy.contains('.q-field', 'Gender').should('contain', 'Women')
    cy.checkAccessibility()
  })
})
