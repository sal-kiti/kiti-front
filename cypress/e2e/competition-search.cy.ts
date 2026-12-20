import { fakeCompetition } from '../../tests/fixtures/competitions'

describe('Competition search', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/resultlist/?*', []).as('results')
    cy.intercept('GET', '**/api/competitionlayouts/?*', { count: 0, results: [] }).as('layout')
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('user')
    cy.intercept('GET', '**/api/competitionlevels/?*', {
      count: 2,
      results: [
        { id: 1, name: 'Open' },
        { id: 2, name: 'National' },
      ],
    }).as('levels')
    cy.intercept('GET', '**/api/sports/?*', {
      count: 2,
      results: [
        { id: 1, name: 'Shooting' },
        { id: 2, name: 'Other' },
      ],
    }).as('sports')
    cy.intercept('GET', '**/api/competitiontypes/?*', {
      count: 2,
      results: [
        { id: 3, name: 'Rifle' },
        { id: 4, name: 'Pistol' },
      ],
    }).as('types')
  })

  it('reloads filtered results and reference data in the selected language', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', '**/api/sports/?*', (req) => {
      const fi = req.headers['accept-language'] === 'fi'
      req.reply({
        count: 2,
        results: [
          { id: 1, name: fi ? 'Lajiryhmä' : 'Sport' },
          { id: 2, name: fi ? 'Muu' : 'Other' },
        ],
      })
    }).as('localizedSports')
    cy.intercept('GET', '**/api/competitionlevels/?*', (req) => {
      req.reply({
        count: 1,
        results: [{ id: 2, name: req.headers['accept-language'] === 'fi' ? 'Luokitus' : 'Level' }],
      })
    }).as('localizedLevels')
    cy.intercept('GET', '**/api/competitiontypes/?*', (req) => {
      req.reply({
        count: 1,
        results: [{ id: 3, name: req.headers['accept-language'] === 'fi' ? 'Kivääri' : 'Rifle' }],
      })
    }).as('localizedTypes')
    cy.intercept('GET', '**/api/competitions/?*', (req) => {
      req.reply({
        count: 1,
        results: [
          {
            ...fakeCompetition,
            name: req.headers['accept-language'] === 'fi' ? 'Kilpailu' : 'Competition',
          },
        ],
      })
    }).as('localizedSearch')
    cy.appVisit('/competitions?load=1&future=1&sport=1&type=3&level=2')
    cy.wait(
      ['@user', '@localizedSports', '@localizedLevels', '@localizedTypes', '@localizedSearch'],
      {
        requestTimeout: 20000,
      },
    )
    cy.get('.keyword-selection input[type="text"]').type('draft')
    cy.get('nav').contains('Menu').click()
    cy.get('.q-menu [aria-label="FI Suomi"]').click()
    cy.wait(
      ['@user', '@localizedSports', '@localizedLevels', '@localizedTypes', '@localizedSearch'],
      {
        requestTimeout: 20000,
      },
    ).then((requests) => {
      for (const request of requests)
        expect(request.request.headers['accept-language']).to.equal('fi')
      expect(requests[4]!.request.query).to.include({
        sport: '1',
        type: '3',
        level: '2',
        page: '1',
      })
    })
    cy.contains('button', 'Lajiryhmä').should('be.visible')
    cy.get('#competition-levels').should('contain.text', 'Luokitus')
    cy.get('#competition-types').should('contain.text', 'Kivääri')
    cy.get('.competition-results').should('contain.text', 'Kilpailu')
    cy.get('.keyword-selection input[type="text"]').should('have.value', 'draft')
  })

  it('restores sport and types and submits changed filters', () => {
    cy.intercept('GET', '**/api/competitions/?*', { count: 0, results: [] }).as('search')
    cy.appVisit('/competitions?load=1&future=1&sport=1&type=3%2C4&level=2')
    cy.wait(['@user', '@levels', '@sports', '@types', '@search'], { requestTimeout: 20000 }).then(
      (requests) => {
        expect(requests[3]!.request.query).to.include({ sport: '1' })
        expect(requests[4]!.request.query).to.include({ sport: '1', type: '3,4', level: '2' })
      },
    )
    cy.get('.sport-selection')
      .contains('button', 'Shooting')
      .should('have.attr', 'aria-pressed', 'true')
    cy.get('#competition-types')
      .should(($select) => {
        expect($select.val()).to.deep.equal(['3', '4'])
      })
      .select(['4'])
    cy.contains('button', 'Search').click()
    cy.wait('@search').its('request.query').should('include', { sport: '1', type: '4', level: '2' })
    cy.reload()
    cy.wait(['@sports', '@types', '@search'], { requestTimeout: 20000 })
    cy.get('#competition-types').should(($select) => {
      expect($select.val()).to.deep.equal(['4'])
    })
    cy.intercept('GET', '**/api/competitiontypes/?*', {
      count: 1,
      results: [{ id: 5, name: 'New type' }],
    }).as('otherTypes')
    cy.get('.sport-selection').contains('button', 'Other').focus().type('{enter}')
    cy.wait('@otherTypes').its('request.query').should('include', { sport: '2' })
    cy.get('.sport-selection')
      .contains('button', 'Other')
      .should('have.attr', 'aria-pressed', 'true')
    cy.get('#competition-types').should(($select) => {
      expect($select.val()).to.deep.equal([])
    })
  })

  it('loads legacy saved searches with a truthy load marker', () => {
    cy.intercept('GET', '**/api/competitions/?*', { count: 0, results: [] }).as('search')
    cy.appVisit('/competition/search/?load=true&future=true&sport=1')
    cy.wait(['@user', '@search'], { requestTimeout: 20000 }).then((requests) => {
      expect(requests[1]!.request.query).to.include({ sport: '1', page: '1' })
      expect(requests[1]!.request.query).not.to.have.property('until')
    })
    cy.get('.keyword-selection .q-checkbox').should('have.attr', 'aria-checked', 'true')
    cy.location('pathname').should('match', /\/competitions$/)
  })

  it('keeps the sport buttons first and dates together across screen sizes', () => {
    cy.intercept('GET', '**/api/competitionlevels/?*', {
      count: 12,
      results: Array.from({ length: 12 }, (_, index) => ({
        id: index + 1,
        name: `Level ${index + 1}`,
      })),
    }).as('levels')
    cy.intercept('GET', '**/api/competitiontypes/?*', {
      count: 12,
      results: Array.from({ length: 12 }, (_, index) => ({
        id: index + 1,
        name: `Type ${index + 1}`,
      })),
    }).as('types')
    cy.intercept('GET', '**/api/sports/?*', {
      count: 2,
      results: [
        { id: 1, name: 'Shooting' },
        { id: 2, name: 'LongSportName'.repeat(12) },
      ],
    }).as('sports')
    cy.viewport(320, 800)
    cy.appVisit('/competitions')
    cy.wait(['@user', '@levels', '@sports'], { requestTimeout: 20000 })
    cy.get('.sport-selection')
      .contains('button', 'All sports')
      .should('have.attr', 'aria-pressed', 'true')
    cy.get('.keyword-selection').contains('label', 'Keywords').should('be.visible')
    cy.get('.sport-selection').contains('button', 'Shooting').click()
    cy.wait('@types')
    for (const width of [320, 768, 1200]) {
      cy.viewport(width, 800)
      cy.get('.search-form').should(($form) => {
        const level = $form.find('#competition-levels')[0]!
        const type = $form.find('#competition-types')[0]!
        const date = $form.find('.date-selection')[0]!
        const keyword = $form.find('.keyword-selection')[0]!
        const actions = $form.find('.search-actions')[0]!
        const fields = [level.parentElement!, type.parentElement!, date, keyword]
        expect(level.getAttribute('size')).to.equal('10')
        expect(type.getAttribute('size')).to.equal('10')
        for (const select of [level, type]) {
          expect(select.clientHeight).to.be.at.least(
            select.querySelector('option')!.getBoundingClientRect().height * 10,
          )
        }
        for (const field of fields) {
          expect(actions.getBoundingClientRect().top).to.be.at.least(
            field.getBoundingClientRect().bottom,
          )
        }
        for (const field of fields.slice(1)) {
          if (
            Math.abs(field.getBoundingClientRect().top - fields[0]!.getBoundingClientRect().top) <
            10
          ) {
            expect(field.getBoundingClientRect().top).to.be.closeTo(
              fields[0]!.getBoundingClientRect().top,
              1,
            )
          }
        }
        expect($form.find('.keyword-selection .q-checkbox')).to.have.length(1)
        expect($form.find('.search-actions button')).to.have.length(2)
      })
      cy.get('#competition-date-heading').should('have.text', 'Date')
      cy.get('#competition-other-heading').should('have.text', 'Other filters')
      cy.get('.date-selection').should(($group) => {
        const fields = $group.find('input[type="date"]')
        expect(fields).to.have.length(2)
        const start = fields[0]!.getBoundingClientRect()
        const end = fields[1]!.getBoundingClientRect()
        expect(start.left).to.equal(end.left)
        expect(start.bottom).to.be.at.most(end.top)
        const dateFields = $group.find('.q-field')
        const firstBox = dateFields[0]!.getBoundingClientRect()
        const secondBox = dateFields[1]!.getBoundingClientRect()
        const button = $group.find('.q-btn')[0]!.getBoundingClientRect()
        const gap = parseFloat(getComputedStyle(document.documentElement).fontSize)
        expect(secondBox.top - firstBox.bottom).to.be.closeTo(gap, 1)
        expect(button.top - secondBox.bottom).to.be.closeTo(gap, 1)
      })
      cy.get('.keyword-selection .q-checkbox').should(($checkbox) => {
        const icon = $checkbox.find('.q-checkbox__inner')[0]!.getBoundingClientRect()
        const label = $checkbox.find('.q-checkbox__label')[0]!.getBoundingClientRect()
        expect(label.left).to.be.at.least(icon.right)
        expect(label.top).to.be.lessThan(icon.bottom)
        expect(label.bottom).to.be.greaterThan(icon.top)
      })
      cy.document()
        .its('documentElement')
        .should(($html) => {
          expect($html.scrollWidth).to.be.at.most($html.clientWidth)
        })
    }
    cy.get('.search-form').should(($form) => {
      const level = $form.find('#competition-levels')[0]!.getBoundingClientRect()
      const type = $form.find('#competition-types')[0]!.getBoundingClientRect()
      const date = $form.find('.date-selection .q-field')[0]!.getBoundingClientRect()
      const keyword = $form.find('.keyword-selection .q-field')[0]!.getBoundingClientRect()
      expect(type.top).to.be.closeTo(level.top, 1)
      expect(date.top).to.be.closeTo(level.top, 1)
      expect(keyword.top).to.be.closeTo(level.top, 1)
    })
    cy.get('.sport-selection').contains('button', 'All sports').click()
    cy.get('#competition-types').should('not.exist')
    cy.get('.sport-selection')
      .contains('button', 'All sports')
      .should('have.attr', 'aria-pressed', 'true')
  })

  it('restores and submits multiple competition levels', () => {
    cy.intercept('GET', '**/api/competitions/?*', { count: 0, results: [] }).as('search')
    cy.appVisit('/competitions?load=1&future=1&level=1%2C2')
    cy.wait(['@user', '@levels', '@search'], { requestTimeout: 20000 }).then((interceptions) => {
      expect(interceptions[2]!.request.query).to.include({ level: '1,2' })
    })
    cy.get('#competition-levels').should(($select) => {
      expect($select.val()).to.deep.equal(['1', '2'])
    })
    cy.get('#competition-levels').select(['2'])
    cy.contains('button', 'Search').click()
    cy.wait('@search').its('request.query').should('include', { level: '2' })
    cy.location('search').should('contain', 'level=2')
    cy.reload()
    cy.wait(['@levels', '@search'], { requestTimeout: 20000 })
    cy.get('#competition-levels').should(($select) => {
      expect($select.val()).to.deep.equal(['2'])
    })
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
    cy.get('.keyword-selection input[type="text"]').type('Test')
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
    cy.get('dl')
      .contains('a', 'Test Event')
      .should('have.attr', 'href')
      .and('match', /\/events\/42$/)
    cy.go('back')
    cy.wait('@search')
    cy.get('.keyword-selection input[type="text"]').should('have.value', 'Test')
    cy.get('.competition-result').contains('Test Event').closest('tr').click()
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
    cy.get('.competition-results tbody tr').last().click('right')
    cy.wait('@detail')
    cy.contains('h1', 'Test competition').should('be.visible')
  })
})
