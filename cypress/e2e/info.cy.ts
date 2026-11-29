describe('Info pages', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('user')
    cy.intercept('GET', '**/api/sports/?*', {
      count: 1,
      results: [{ id: 1, name: 'Shooting' }],
    })
    cy.intercept('GET', '**/api/categories/?*', {
      count: 1,
      results: [{ id: 4, name: 'Women', abbreviation: 'W', team: false, gender: 'W' }],
    })
    cy.intercept('GET', '**/api/competitiontypes/?*', {
      count: 1,
      results: [{ id: 3, name: 'Rifle', abbreviation: 'R', personal: true, team: false }],
    })
    cy.intercept('GET', '**/api/competitiontypes/3/', {
      id: 3,
      name: 'Rifle',
      abbreviation: 'R',
      personal: true,
      team: false,
      sport: 1,
      layout: 7,
    })
    cy.intercept('GET', '**/api/competitionlayouts/?*', {
      count: 2,
      results: [
        { id: 2, type: 7, label: '', name: 'nolimit', block: 0, row: 1, col: 0 },
        { id: 1, type: 7, label: 'Total', name: 'total', block: 1, row: 1, col: 1 },
      ],
    })
    cy.intercept('GET', '**/api/organizations/?*', {
      count: 1,
      results: [{ id: 1, name: 'Test Club', abbreviation: 'TC', external: false, areas: [2] }],
    })
    cy.intercept('GET', '**/api/areas/?*', {
      count: 1,
      results: [{ id: 2, name: 'North', abbreviation: 'N' }],
    })
  })

  it('browses sports information down to a competition type', () => {
    cy.viewport(1200, 800)
    cy.appVisit('/info')
    cy.contains('a', 'Go to sports information').click()
    cy.contains('button', 'Shooting').click()
    cy.contains('td', 'Women').should('be.visible')
    cy.contains('tr', 'Rifle').click()
    cy.get('h1').should('contain.text', 'Rifle')
    cy.contains('th', 'Total').should('be.visible')
  })

  it('lists organizations with areas', () => {
    cy.viewport(390, 844)
    cy.appVisit('/info/organizations')
    cy.contains('tr', 'Test Club').should('contain.text', 'North')
  })
})
