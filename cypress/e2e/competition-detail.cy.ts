import { fakeCompetition } from '../../tests/fixtures/competitions'
import { authenticatedUser, staffUser } from '../../tests/fixtures/users'

describe('Competition detail status', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/resultlist/?*', []).as('results')
    cy.intercept('GET', '**/api/competitionlayouts/?*', { count: 0, results: [] }).as('layout')
    cy.intercept('GET', '**/api/competitions/1/', {
      ...fakeCompetition,
      locked: true,
      approved: false,
      public: true,
      trial: false,
    }).as('competition')
  })

  it('edits competition details without changing its layout or status', () => {
    const competition = { ...fakeCompetition, permissions: { update: true }, layout: 3 }
    cy.intercept('GET', '**/api/users/current/', staffUser).as('user')
    cy.intercept('GET', '**/api/competitions/1/', competition).as('competition')
    cy.intercept('GET', '**/api/organizations/?*', { count: 0, results: [] })
    cy.intercept('GET', '**/api/sports/?*', { count: 1, results: [{ id: 1, name: 'Rifle' }] })
    cy.intercept('GET', '**/api/competitionlevels/?*', {
      count: 1,
      results: [competition.level_info],
    })
    cy.intercept('GET', '**/api/competitiontypes/?*', {
      count: 1,
      results: [competition.type_info],
    }).as('types')
    cy.intercept('PATCH', '**/api/competitions/1/', (request) => {
      request.reply({ ...competition, ...request.body })
    }).as('update')
    cy.viewport(320, 800)
    cy.appVisit('/competitions/1')
    cy.wait(['@user', '@competition'], { requestTimeout: 20000 })
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.contains('a', 'Edit competition').click()
    cy.wait('@types')
    for (const width of [320, 1200]) {
      cy.viewport(width, 800)
      cy.document()
        .its('documentElement')
        .should(($html) => {
          expect($html.scrollWidth).to.be.at.most($html.clientWidth)
        })
    }
    cy.get('form input').first().focus().clear().type('Updated competition')
    cy.contains('button', 'Save competition').click()
    cy.wait('@update').its('request.body').should('deep.equal', {
      name: 'Updated competition',
      description: competition.description,
      location: competition.location,
      date_start: competition.date_start,
      date_end: competition.date_end,
      organization: 1,
      type: 1,
      level: 1,
    })
    cy.location('pathname').should('match', /\/competitions\/1$/)
  })

  it('shows read-only statuses to staff at narrow and wide viewport sizes', () => {
    cy.intercept('GET', '**/api/users/current/', staffUser).as('user')
    cy.viewport(320, 800)
    cy.appVisit('/competitions/1')
    cy.wait(['@user', '@competition'], { requestTimeout: 20000 })
    for (const width of [320, 1200]) {
      cy.viewport(width, 800)
      cy.get('.competition-details').within(() => {
        cy.contains('dt', 'Locked').next('dd').should('have.text', 'Locked')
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
    cy.get('.competition-details').contains('dt', 'Locked').should('be.visible')
    cy.get('.competition-details').contains('dt', 'Trial competition').should('not.exist')
    cy.intercept('GET', '**/api/users/current/', authenticatedUser).as('ordinaryUser')
    cy.reload()
    cy.wait(['@ordinaryUser', '@competition'], { requestTimeout: 20000 })
    cy.get('.competition-details').contains('dt', 'Locked').should('not.exist')
    cy.get('.competition-details').contains('dt', 'Trial competition').should('not.exist')
  })

  it('updates status and keeps the previous value when a subsequent update is denied', () => {
    const competition = {
      ...fakeCompetition,
      permissions: { update: true },
      locked: false,
      approved: false,
      public: false,
      trial: false,
    }
    cy.intercept('GET', '**/api/users/current/', staffUser).as('user')
    cy.intercept('GET', '**/api/competitions/1/', competition).as('competition')
    cy.intercept('PATCH', '**/api/competitions/1/', {
      ...competition,
      locked: true,
    }).as('update')
    cy.viewport(320, 800)
    cy.appVisit('/competitions/1')
    cy.wait(['@user', '@competition'], { requestTimeout: 20000 })
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.get('[role="switch"][aria-label="Locked"]').click()
    cy.wait('@update').its('request.body').should('deep.equal', { locked: true })
    cy.get('[role="switch"][aria-label="Locked"]').should('have.attr', 'aria-checked', 'true')
    cy.intercept('PATCH', '**/api/competitions/1/', { statusCode: 403 }).as('denied')
    cy.get('[role="switch"][aria-label="Approved"]').click()
    cy.wait('@denied').its('request.body').should('deep.equal', { approved: true })
    cy.get('[role="alert"]').should(
      'contain.text',
      'You do not have permission to update this competition.',
    )
    cy.get('[role="switch"][aria-label="Approved"]').should('have.attr', 'aria-checked', 'false')
    cy.document()
      .its('documentElement')
      .should(($html) => {
        expect($html.scrollWidth).to.be.at.most($html.clientWidth)
      })
  })

  it('keeps status read-only when the server does not grant update permission', () => {
    cy.intercept('GET', '**/api/users/current/', staffUser).as('user')
    cy.appVisit('/competitions/1')
    cy.wait(['@user', '@competition'], { requestTimeout: 20000 })
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.get('[role="switch"][aria-label="Locked"]').should('not.exist')
    cy.get('.competition-details').contains('dt', 'Locked').next('dd').should('have.text', 'Locked')
  })

  it('displays competition results and retries a failed request', () => {
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('user')
    cy.intercept('GET', '**/api/resultlist/?*', { statusCode: 403 }).as('denied')
    cy.viewport(320, 800)
    cy.appVisit('/competitions/1')
    cy.wait(['@user', '@competition', '@denied'], { requestTimeout: 20000 })
    cy.get('[role="alert"]').should('contain.text', 'Could not load competition results.')
    cy.intercept('GET', '**/api/resultlist/?*', [
      {
        id: 1,
        athlete: null,
        first_name: 'Ada',
        last_name: 'Example',
        team_members: [],
        organization: 'ABC',
        category: 'W',
        elimination_category: null,
        result: '123.45',
        decimals: 1,
        position: 1,
        partial: [],
        record: [],
        approved: true,
      },
    ]).as('retryResults')
    cy.get('[role="alert"]').contains('Retry').click()
    cy.wait('@retryResults').its('request.query').should('include', {
      competition: '1',
      external: '1',
      ordering: 'category,position',
      'fields!': 'competition',
    })
    cy.contains('h3', 'W').should('be.visible')
    cy.contains('td', 'Ada Example').should('be.visible')
    cy.contains('td', '123,5').should('be.visible')
    cy.contains('button', 'Media results').should('not.exist')
    cy.contains('td', '123,5').click()
    cy.get('.result-detail').within(() => {
      cy.contains('h2', 'Ada Example').should('be.visible')
      cy.contains('td', '123,5').should('be.visible')
      cy.contains('button', 'Close').click()
    })
    cy.get('[aria-label="Details: Ada Example"]').focus()
    cy.press(Cypress.Keyboard.Keys.ENTER)
    cy.get('.result-detail').contains('h2', 'Ada Example').should('be.visible')
    cy.document()
      .its('documentElement')
      .should(($html) => {
        expect($html.scrollWidth).to.be.at.most($html.clientWidth)
      })
  })

  it('keeps breadcrumbs and result details readable in dark mode', () => {
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('user')
    cy.intercept('GET', '**/api/resultlist/?*', [
      {
        id: 1,
        athlete: null,
        first_name: 'Ada',
        last_name: 'Example',
        team_members: [],
        organization: 'ABC',
        category: 'W',
        elimination_category: null,
        result: '123.45',
        decimals: 1,
        position: 1,
        partial: [],
        record: [],
        approved: true,
      },
    ]).as('results')
    cy.appVisit('/competitions/1')
    cy.wait(['@user', '@competition', '@results'], { requestTimeout: 20000 })
    cy.get('[role="switch"][aria-label="Dark mode"]').click()
    cy.get('body').should('have.class', 'body--dark')
    cy.get('[aria-label="Details: Ada Example"]').should('be.visible')
    cy.get('.q-breadcrumbs a').first().should('have.css', 'text-decoration-line', 'underline')
    cy.checkAccessibility()
  })

  it('only offers media results to authenticated users', () => {
    cy.intercept('GET', '**/api/users/current/', authenticatedUser).as('user')
    cy.intercept('GET', '**/api/resultlist/?*', [
      {
        id: 1,
        athlete: null,
        first_name: 'Ada',
        last_name: 'Example',
        team_members: [],
        organization: 'ABC',
        category: 'W',
        elimination_category: null,
        result: '123.45',
        decimals: 1,
        position: 1,
        partial: [],
        record: [],
        approved: true,
      },
    ]).as('populatedResults')
    cy.appVisit('/competitions/1')
    cy.wait(['@user', '@competition', '@populatedResults'])
    cy.contains('button', 'Media results').should('be.visible').and('not.be.disabled')
  })

  it('renders the competition layout and partial scores responsively', () => {
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('user')
    cy.intercept('GET', '**/api/competitions/1/', { ...fakeCompetition, layout: 4 }).as(
      'competition',
    )
    cy.intercept('GET', '**/api/competitionlayouts/?*', {
      count: 6,
      results: [
        { id: 1, type: 4, block: 0, row: 1, col: 0, name: 'nolimit', label: 'preliminary' },
        { id: 5, type: 4, block: 0, row: 1, col: 1, name: 'fin', label: 'final' },
        { id: 2, type: 4, block: 1, row: 1, col: 1, name: 'athlete', label: 'Athlete' },
        { id: 3, type: 4, block: 1, row: 1, col: 2, name: 'part-1', label: 'Series' },
        { id: 4, type: 4, block: 1, row: 1, col: 3, name: 'result', label: 'Result', hide: 'md' },
        { id: 6, type: 4, block: 2, row: 1, col: 1, name: 'athlete', label: 'Athlete' },
      ],
    }).as('customLayout')
    cy.intercept('GET', '**/api/resultlist/?*', [
      {
        id: 1,
        athlete: null,
        first_name: 'Ada',
        last_name: 'Example',
        team_members: [],
        organization: 'ABC',
        category: 'W',
        elimination_category: null,
        result: '123.4',
        decimals: 1,
        position: 1,
        record: [],
        approved: true,
        partial: [
          {
            id: 1,
            type: { id: 1, name: 'Series', abbreviation: 'part' },
            order: 1,
            value: '98.4',
            decimals: 1,
          },
          {
            id: 2,
            type: { id: 2, name: 'Final', abbreviation: 'fin' },
            order: 1,
            value: '12',
          },
        ],
      },
    ]).as('customResults')
    cy.viewport(320, 800)
    cy.appVisit('/competitions/1')
    cy.wait(['@user', '@competition', '@customResults', '@customLayout'], {
      requestTimeout: 20000,
    }).then((requests) => expect(requests[3]!.request.query).to.include({ type: '4' }))
    cy.get('.results-table h4').should('not.exist')
    cy.get('.results-table table').should('have.length', 2)
    cy.get('.results-table').first().contains('td', '98,4').should('be.visible')
    cy.get('.results-table').first().contains('th', 'Result').should('not.be.visible')
    for (const width of [320, 1200]) {
      cy.viewport(width, 800)
      cy.get('.results-table').should(($blocks) => {
        const first = $blocks[0]!.getBoundingClientRect()
        const second = $blocks[1]!.getBoundingClientRect()
        expect(second.top - first.bottom).to.be.at.least(32)
      })
    }
    cy.get('.results-table').first().contains('th', 'Result').should('be.visible')
    cy.get('.results-table').first().contains('td', '123,4').should('be.visible')
  })
})
