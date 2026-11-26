describe('Main Layout', () => {
  beforeEach(() => {
    cy.viewport(1200, 800)
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('currentUser')
    cy.appVisit('/')
    cy.wait('@currentUser')
  })

  it('displays the logo', () => {
    cy.get('img.logo-img').should('be.visible').and('have.attr', 'src').and('include', 'logo.png')
  })

  it('displays the app title', () => {
    cy.get('.q-toolbar__title').contains('Kiti')
  })

  it('displays the menu items', () => {
    const menuItems = ['Events', 'Competitions', 'Statistics', 'Records', 'Athletes', 'Info']
    menuItems.forEach((item) => {
      cy.contains(item).should('be.visible')
    })
  })

  it('displays the language switcher', () => {
    cy.get('.q-btn:visible').contains('en').should('be.visible')
    cy.get('.q-btn:visible').contains('fi').should('be.visible')
  })

  it('switches language when a language is selected', () => {
    cy.get('.q-btn').contains('fi').click()
    cy.contains('Tapahtumat').should('be.visible')
  })

  it('sends the selected language on subsequent API requests', () => {
    cy.intercept('GET', '**/api/events/**', {
      count: 0,
      next: null,
      previous: null,
      results: [],
    }).as('events')
    cy.get('.q-btn').contains('fi').click()
    cy.contains('Tapahtumat').click()
    cy.wait('@events').its('request.headers.accept-language').should('eq', 'fi')
  })

  it('displays the login button', () => {
    cy.get('.q-btn').contains('Login').should('be.visible')
  })

  describe('Current user loading', () => {
    it('shows an error and recovers after retrying', () => {
      cy.intercept('GET', '**/api/users/current/', {
        statusCode: 500,
        body: {},
      }).as('userError')
      cy.appVisit('/')
      cy.wait('@userError')
      cy.get('[role="alert"]').should('contain.text', 'Unable to load your sign-in status.')
      cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('userRetry')
      cy.get('[role="alert"]').contains('Retry').click()
      cy.wait('@userRetry')
      cy.get('[role="alert"]').should('not.exist')
      cy.contains('Login').should('be.visible')
    })
  })
})
