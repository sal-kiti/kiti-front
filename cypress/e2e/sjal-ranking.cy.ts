import { unauthenticatedUser } from '../../tests/fixtures/users'

const sjal = Cypress.expose('ORGANIZATION_PROFILE') === 'sjal' ? describe : describe.skip

sjal('SJAL rankings', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/**', { count: 0, results: [] })
    cy.intercept('GET', '**/api/users/current/', unauthenticatedUser)
    cy.intercept('GET', '**/api/sjal/ranking/v2/*', {
      results: [
        {
          rank: 1,
          athlete: { id: 7, first_name: 'Aino', last_name: 'Archer', organization: 'Club' },
          result: 1200,
          competitions: 5,
        },
      ],
    }).as('ranking')
  })

  it('shows each rolling division and follows a full ranking link', () => {
    cy.appVisit('/')
    for (const division of ['y', 'n', 'yt', 'nt', 'yv', 'nv', 'ylb', 'nlb', 'ytr', 'ntr']) {
      cy.get(`a[href*="division=${division}&rolling=true"]`, { timeout: 30000 }).should('exist')
    }
    cy.checkAccessibility()
    cy.contains('a', 'Full ranking: NTR').click()
    cy.location('search').should('contain', 'division=ntr')
    cy.contains('button', /^NTR$/)
      .should('have.attr', 'aria-pressed', 'true')
      .and('have.class', 'bg-primary')
    cy.contains('Aino Archer').should('be.visible')
    cy.checkAccessibility()
    cy.reload()
    cy.contains('Aino Archer').should('be.visible')
    cy.contains('button', /^NTR$/).should('have.attr', 'aria-pressed', 'true')
    cy.contains('button', '2020 - 2021').click()
    cy.contains('button', 'Compound').click()
    cy.contains('button', '2020 - 2021')
      .should('have.attr', 'aria-pressed', 'true')
      .and('have.class', 'bg-primary')
    cy.contains('button', 'Compound')
      .should('have.attr', 'aria-pressed', 'true')
      .and('have.class', 'bg-primary')
  })

  it('opens the ranking from the statistics page', () => {
    cy.appVisit('/statistics')
    cy.contains('a.q-btn', 'Ranking').click()
    cy.location('pathname').should('match', /\/statistics\/ranking$/)
  })

  it('shows the selected Divari view', () => {
    cy.intercept('GET', '**/api/divari/seasons/**', {
      count: 1,
      results: [{ id: 1, name: 'Season', date_start: '2025-01-01', date_end: '2025-12-31' }],
    })
    cy.appVisit('/divari?season=1&bow_type=compound')
    cy.contains('button', 'Season').should('have.attr', 'aria-pressed', 'true')
    cy.contains('button', 'Compound')
      .should('have.attr', 'aria-pressed', 'true')
      .and('have.class', 'bg-primary')
    cy.contains('button', 'Competitions').click()
    cy.contains('button', 'Competitions')
      .should('have.attr', 'aria-pressed', 'true')
      .and('have.class', 'bg-primary')
    cy.contains('button', 'Barebow').click()
    cy.contains('button', 'Barebow')
      .should('have.attr', 'aria-pressed', 'true')
      .and('have.class', 'bg-primary')
    cy.checkAccessibility()
  })
})
