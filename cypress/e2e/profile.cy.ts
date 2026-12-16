import { authenticatedUser, staffUser, unauthenticatedUser } from '../../tests/fixtures/users'

describe('E2E fixture organization profile', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/**', { count: 0, results: [] })
  })

  it('renders fixture branding and home content and switches its translations', () => {
    cy.intercept('GET', '**/api/users/current/', unauthenticatedUser).as('user')
    cy.viewport(1280, 844)
    cy.appVisit('/')
    cy.wait('@user')

    cy.get('.header-logo').should('have.text', 'Fixture Federation')
    cy.get('.header-logo img').should('not.exist')
    cy.get('.q-toolbar__title').should('contain.text', 'Fixture Kiti')
    cy.get('h1').should('have.text', 'Fixture home page')
    cy.title().should('eq', 'Fixture Home | Fixture Kiti')
    cy.get('a[href$="/events"]').should('be.visible')
    cy.get('html').should(($html) => {
      expect($html.attr('lang')).to.match(/^en(?:-|$)/)
    })

    cy.get('[aria-label="FI Suomi"]').click()
    cy.get('.header-logo').should('have.text', 'Testiliitto')
    cy.get('.q-toolbar__title').should('contain.text', 'Testi-Kiti')
    cy.get('h1').should('have.text', 'Testiprofiilin etusivu')
    cy.title().should('eq', 'Testikoti | Testi-Kiti')
    cy.get('html').should('have.attr', 'lang', 'fi')
    cy.checkAccessibility()
    cy.viewport(390, 844)
    cy.get('.q-toolbar').then(($toolbar) => {
      expect($toolbar[0]!.scrollWidth).to.be.at.most($toolbar[0]!.clientWidth)
    })

    cy.reload()
    cy.get('html').should('have.attr', 'lang', 'fi')
    cy.get('h1').should('have.text', 'Testiprofiilin etusivu')
  })

  for (const [label, user] of [
    ['staff', staffUser],
    ['non-staff', authenticatedUser],
  ] as const) {
    it(`does not expose Pohjolan malja to ${label} users`, () => {
      cy.intercept('GET', '**/api/users/current/', user).as('user')
      cy.appVisit('/statistics')
      cy.wait('@user')

      cy.contains('a', 'Pohjolan malja').should('not.exist')
    })
  }

  it('keeps the disabled feature unavailable at direct, trailing-slash, and legacy URLs', () => {
    cy.intercept('GET', '**/api/users/current/', unauthenticatedUser).as('user')
    for (const path of [
      '/statistics/malja?year=2022',
      '/statistics/malja/?year=2022',
      '/#/statistics/malja/?year=2022',
    ]) {
      cy.appVisit(path)
      cy.wait('@user')
      cy.contains('p', 'Page not found').should('be.visible')
    }
  })

  it('preserves the base-aware deep link in the login return path', () => {
    cy.intercept('GET', '**/api/users/current/', unauthenticatedUser).as('user')
    cy.appVisit('/info?source=profile#details')
    cy.wait('@user')

    cy.contains('.q-header a', 'Login')
      .invoke('attr', 'href')
      .then((href) => {
        expect(href).to.be.a('string')
        const loginUrl = new URL(href!, window.location.origin)
        const base = (Cypress.expose('APP_PUBLIC_PATH') as string) || '/'
        expect(loginUrl.searchParams.get('next')).to.equal(
          `${base.replace(/\/$/, '')}/info?source=profile#details`,
        )
      })
  })

  it('announces a user API error and recovers when the retry succeeds', () => {
    let requests = 0
    cy.intercept('GET', '**/api/users/current/', (request) => {
      requests += 1
      request.reply(
        requests === 1
          ? { statusCode: 503, body: { detail: 'Unavailable' } }
          : { statusCode: 200, body: unauthenticatedUser },
      )
    }).as('user')
    cy.appVisit('/')
    cy.wait('@user')

    cy.get('[role="alert"]').should('contain.text', 'Unable to load your sign-in status.')
    cy.get('[role="alert"]').contains('button', 'Retry').click()
    cy.wait('@user')
    cy.get('[role="alert"]').should('not.exist')
    cy.get('h1').should('have.text', 'Fixture home page')
  })
})
