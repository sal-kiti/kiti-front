import { fakeCompetition } from '../../tests/fixtures/competitions'

describe('Competition search', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('user')
  })

  it('searches and opens competition details from a narrow screen', () => {
    cy.viewport(320, 800)
    cy.intercept('GET', '**/api/competitions/?*', {
      count: 1,
      results: [fakeCompetition],
    }).as('search')
    cy.intercept('GET', '**/api/competitions/1/', fakeCompetition).as('detail')
    cy.appVisit('/competitions')
    cy.wait('@user', { requestTimeout: 20000 })
    cy.contains('Enter search criteria').should('be.visible')
    cy.get('.search-form input').first().type('Test')
    cy.contains('button', 'Search').click()
    cy.wait('@search')
      .its('request.query')
      .should('include', {
        search: 'Test',
        page: '1',
        limit: '25',
        until: new Date().toISOString().slice(0, 10),
      })
    cy.contains('a', 'Test competition').focus()
    cy.press(Cypress.Keyboard.Keys.ENTER)
    cy.wait('@detail')
    cy.contains('h1', 'Test competition').should('be.visible')
    cy.get('dl').contains('a', 'Test Event').should('have.attr', 'href').and('match', /\/events\/42$/)
    cy.go('back')
    cy.wait('@search')
    cy.get('.search-form input').first().should('have.value', 'Test')
    cy.get('.competition-result').contains('Test Event').click()
    cy.wait('@detail')
    cy.contains('h1', 'Test competition').should('be.visible')
  })

  it('surfaces a denied request and retries saved searches', () => {
    cy.intercept('GET', '**/api/competitions/?*', { statusCode: 403 }).as('denied')
    cy.appVisit('/competitions?load=1&search=test&future=1')
    cy.wait(['@user', '@denied'], { requestTimeout: 20000 })
    cy.get('[role="alert"]').should('contain.text', 'Failed to load data')
    cy.intercept('GET', '**/api/competitions/?*', {
      count: 0,
      results: [],
    }).as('retry')
    cy.get('[role="alert"]').contains('button', 'Retry').click()
    cy.wait('@retry').then(({ request }) => {
      expect(request.query).to.include({ search: 'test' })
      expect(request.query).not.to.have.property('until')
    })
    cy.contains('No competitions found').should('be.visible')
  })

  it('shows legacy result details without horizontal overflow across screen sizes', () => {
    const type = 'LongCompetitionType'.repeat(8)
    const level = 'LongCompetitionLevel'.repeat(8)
    const organizer = 'LongOrganization'.repeat(8)
    cy.viewport(320, 800)
    cy.intercept('GET', '**/api/competitions/?*', {
      count: 1,
      results: [
        {
          ...fakeCompetition,
          type_info: { ...fakeCompetition.type_info, name: type },
          level_info: { ...fakeCompetition.level_info, name: level },
          organization_info: { ...fakeCompetition.organization_info, name: organizer },
        },
      ],
    }).as('search')
    cy.intercept('GET', '**/api/competitions/1/', fakeCompetition).as('detail')
    cy.appVisit('/competitions?load=1&future=1')
    cy.wait(['@user', '@search'], { requestTimeout: 20000 })
    cy.get('.competition-results').within(() => {
      cy.get('thead').contains('Date').should('not.be.visible')
      cy.get('.competition-result-date').should('be.visible').and('contain.text', '2024-01-01')
      cy.get('.competition-result')
        .should('contain.text', type)
        .and('contain.text', level)
        .and('contain.text', organizer)
      cy.contains('Test Event').should('be.visible')
      cy.contains('a', 'Test Event').should('not.exist')
      cy.get('.event-date').should('have.length', 4)
      cy.get('.competition-result-date .event-date').each(($date) => {
        expect(getComputedStyle($date[0]!).whiteSpace).to.equal('nowrap')
        expect($date[0]!.getClientRects()).to.have.length(1)
      })
      cy.get('.q-table__middle').should(($table) => {
        expect($table[0]!.scrollWidth).to.be.at.most($table[0]!.clientWidth)
      })
    })
    cy.viewport(1200, 800)
    cy.get('.competition-results').within(() => {
      cy.get('thead').contains('Date').should('be.visible')
      cy.get('thead').contains('Level').should('be.visible')
      cy.get('thead').contains('Organisation').should('be.visible')
      cy.get('.competition-result-date').should('not.be.visible')
      cy.get('.q-table__middle').should(($table) => {
        expect($table[0]!.scrollWidth).to.be.at.most($table[0]!.clientWidth)
      })
    })
    cy.get('.competition-results tbody tr td').last().click()
    cy.wait('@detail')
    cy.contains('h1', 'Test competition').should('be.visible')
  })
})
