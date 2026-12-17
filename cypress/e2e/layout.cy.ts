import { authenticatedUser } from '../../tests/fixtures/users'

describe('Main Layout', () => {
  beforeEach(() => {
    cy.viewport(1200, 800)
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('currentUser')
    cy.appVisit('/')
    cy.wait('@currentUser')
  })

  it('displays the logo', () => {
    // Production builds add a content hash to the file name, so check the loaded image instead.
    cy.get('img.logo-img')
      .should('be.visible')
      .and('have.attr', 'alt', 'Finnish Shooting Sport Federation')
      .and(($img) => {
        expect(($img[0] as HTMLImageElement).naturalWidth).to.be.greaterThan(0)
      })
  })

  it('displays the app title', () => {
    cy.get('.q-toolbar__title').contains('Kiti')
  })

  it('displays the menu items', () => {
    const menuItems = ['Events', 'Competitions', 'Statistics', 'Records', 'Athletes']
    menuItems.forEach((item) => {
      cy.contains(item).should('be.visible')
    })
    cy.get('nav').contains('Info').should('not.exist')
  })

  it('shows Info in navigation for authenticated users', () => {
    cy.intercept('GET', '**/api/users/current/', authenticatedUser).as('authenticatedUser')
    cy.appVisit('/')
    cy.wait('@authenticatedUser')

    cy.get('nav')
      .contains('Info')
      .should('be.visible')
      .and('have.attr', 'href')
      .and('match', /\/info$/)
  })

  it('displays the language switcher', () => {
    cy.get('.q-btn:visible').contains('en').should('be.visible')
    cy.get('.q-btn:visible').contains('fi').should('be.visible')
  })

  it('switches language when a language is selected', () => {
    cy.get('.q-btn').contains('fi').click()
    cy.contains('Tapahtumat').should('be.visible')
    cy.get('html').should('have.attr', 'lang', 'fi')
  })

  it('initializes the document language from the stored language', () => {
    cy.appVisit('/')
    cy.window().then((win) => win.localStorage.setItem('language', 'fi'))
    cy.reload()
    cy.get('html').should('have.attr', 'lang', 'fi')
    cy.contains('Tapahtumat').should('be.visible')
  })

  it('provides a skip link and a named dark mode switch', () => {
    cy.get('[role="switch"][aria-label="Dark mode"]').should('be.visible')
    cy.get('a[href="#main-content"]').focus().should('be.visible').click()
    cy.focused().should('have.id', 'main-content')
  })

  it('sends the selected language on subsequent API requests', () => {
    cy.intercept('GET', '**/api/events/**', {
      count: 0,
      next: null,
      previous: null,
      results: [],
    }).as('events')
    cy.get('.q-btn').contains('fi').click()
    cy.get('.q-toolbar').contains('Tapahtumat').click()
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
