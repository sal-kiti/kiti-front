import { authenticatedUser } from '../../tests/fixtures/users'

describe('Responsive navigation', () => {
  for (const width of [390, 1200]) {
    it(`preserves the current page in the login link at ${width}px`, () => {
      cy.viewport(width, 844)
      cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('user')
      cy.appVisit('/info?source=menu#details')
      cy.wait('@user')

      if (width < 1024) cy.get('nav').contains('Menu').click()
      cy.contains(width < 1024 ? '.q-menu a' : '.q-header a', 'Login')
        .should('be.visible')
        .invoke('attr', 'href')
        .then((href) => {
          expect(href).to.be.a('string')
          const loginUrl = new URL(href!, window.location.origin)
          const base = (Cypress.expose('APP_PUBLIC_PATH') as string) || '/'
          expect(loginUrl.searchParams.get('next')).to.equal(
            `${base.replace(/\/$/, '')}/info?source=menu#details`,
          )
        })
    })
  }

  for (const authenticated of [false, true]) {
    it(`keeps the header controls separate at narrow widths for ${authenticated ? 'authenticated users' : 'guests'}`, () => {
      cy.intercept(
        'GET',
        '**/api/users/current/',
        authenticated ? authenticatedUser : { is_authenticated: false },
      ).as('user')
      cy.viewport(481, 844)
      cy.appVisit('/')
      cy.wait('@user')

      for (const language of ['en', 'fi']) {
        if (language === 'fi') {
          cy.get('nav').contains('Menu').click()
          cy.get('.q-menu [aria-label="FI Suomi"]').click()
        }

        for (const width of [600, 599, 481, 480, 450, 390, 375, 374, 320]) {
          cy.viewport(width, 844)
          cy.get('.q-toolbar__title').should(width > 480 ? 'be.visible' : 'not.be.visible')
          cy.get('.header-logo').should(width > 374 ? 'be.visible' : 'not.be.visible')
          cy.get('.q-header .q-toolbar').then(($toolbar) => {
            const toolbar = $toolbar[0]!
            const elements = Array.from(
              toolbar.querySelectorAll<HTMLElement>(
                '.header-logo, .q-toolbar__title, nav, [role="switch"], [aria-label="EN English"], [aria-label="FI Suomi"]',
              ),
            ).filter((element) => element.getClientRects().length > 0)
            const bounds = elements.map((element) => element.getBoundingClientRect())

            expect(toolbar.scrollWidth, `${language} at ${width}px`).to.be.at.most(
              toolbar.clientWidth,
            )
            const title = toolbar.querySelector<HTMLElement>('.q-toolbar__title')!
            if (width > 480) {
              expect(title.scrollWidth, `${language} title at ${width}px`).to.be.at.most(
                title.clientWidth,
              )
            }
            for (let index = 0; index < bounds.length - 1; index++) {
              expect(bounds[index]!.right, `${language} at ${width}px`).to.be.at.most(
                bounds[index + 1]!.left + 0.5,
              )
            }
          })
        }
      }
    })
  }

  it('offers the available event route and language selection on mobile', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('user')
    cy.appVisit('/')
    cy.wait('@user')

    cy.get('nav[aria-label="Main navigation"]').contains('Menu').click()
    cy.get('.q-menu')
      .contains('Events')
      .should('have.attr', 'href')
      .and('match', /\/events$/)
    cy.get('.q-menu').contains('Competitions').should('not.be.disabled')
    cy.get('.q-menu').contains('Info').should('not.exist')
    cy.get('.q-menu').contains('Login').should('be.visible')
    cy.get('.q-menu [aria-label="FI Suomi"]').click()
    cy.get('html').should('have.attr', 'lang', 'fi')
    cy.get('nav[aria-label="Päänavigaatio"]').contains('Valikko').click()
    cy.get('.q-menu').contains('Kirjaudu').should('be.visible')
    cy.get('.q-menu').contains('Kilpailut').should('not.be.disabled')
  })

  it('shows authenticated controls without exposing unavailable routes', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', '**/api/users/current/', authenticatedUser).as('user')
    cy.appVisit('/')
    cy.wait('@user')

    cy.get('[role="switch"][aria-label="Edit mode"]').should('be.visible').click()
    cy.get('[role="switch"][aria-label="Edit mode"]').should('have.attr', 'aria-checked', 'true')
    cy.get('nav').contains('Menu').click()
    cy.get('.q-menu').contains('Logout').should('be.visible')
    cy.get('.q-menu').contains('Info').should('be.visible')
  })

  it('migrates a legacy hash-history deep link and preserves its search query', () => {
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('user')
    cy.intercept('GET', '**/api/athletes/?*', {
      count: 0,
      page: 1,
      limit: 10,
      num_page: 1,
      results: [],
    }).as('athletes')
    cy.appVisit('/#/athlete/search/?search=ada&load=1')

    cy.wait(['@user', '@athletes'])
    const publicPath = (Cypress.expose('APP_PUBLIC_PATH') as string) || '/'
    const base = publicPath.endsWith('/') ? publicPath.slice(0, -1) : publicPath
    cy.location('pathname').should('eq', `${base}/athletes`)
    cy.location('search').should('eq', '?search=ada&load=1')
    cy.get('h1').should('contain.text', 'Athletes')
  })
})
