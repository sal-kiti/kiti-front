describe('Records search', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('user')
    cy.intercept('GET', '**/api/sports/?*', {
      count: 1,
      results: [{ id: 1, name: 'Shooting' }],
    }).as('sports')
    cy.intercept('GET', '**/api/recordlevels/?*', {
      count: 1,
      results: [{ id: 9, name: 'National', abbreviation: 'SE' }],
    }).as('levels')
    cy.intercept('GET', '**/api/categories/?*', {
      count: 1,
      results: [{ id: 4, name: 'Women' }],
    }).as('categories')
    cy.intercept('GET', '**/api/competitiontypes/?*', {
      count: 1,
      results: [{ id: 3, name: 'Rifle' }],
    }).as('types')
    cy.intercept('GET', '**/api/recordlist/?*', {
      count: 1,
      results: [
        {
          id: 1,
          type: 3,
          category: 'W',
          approved: true,
          historical: false,
          date_start: '2024-01-01',
          partial_result: null,
          result: {
            athlete: { id: 1, first_name: 'Ada', last_name: 'Example' },
            first_name: 'Ada',
            last_name: 'Example',
            organization: 'ABC',
            result: '598',
            decimals: 0,
            team_members: [],
            competition: { id: 7, name: 'Record cup', type_info: { name: 'Rifle' } },
          },
        },
      ],
    }).as('records')
  })

  it('searches records on a mobile viewport', () => {
    cy.viewport(390, 844)
    cy.appVisit('/records')
    cy.contains('button', 'Shooting').click()
    cy.get('#record-category').select('Women')
    cy.contains('button', 'Search').click()
    cy.wait('@records')
      .its('request.url')
      .should('include', 'category=4')
      .and('include', 'level=9')
      .and('include', 'sport=1')
    cy.contains('Ada Example').should('be.visible')
    cy.url().should('include', 'load=1')
  })

  it('loads records from a link on a wide viewport', () => {
    cy.viewport(1280, 800)
    cy.appVisit('/records?sport=1&load=1')
    cy.wait('@records').its('request.url').should('include', 'level=9')
    cy.contains('table', 'Record cup')
    cy.contains('a', 'Record cup').should('have.attr', 'href').and('include', 'competitions/7')
  })
})
