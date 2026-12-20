import { fakeCompetition } from '../../tests/fixtures/competitions'
import { staffUser } from '../../tests/fixtures/users'

const athlete = {
  id: 1,
  first_name: 'Ada',
  last_name: 'Example',
  organization_info: { abbreviation: 'ABC' },
}

describe('Statistics search', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('user')
    cy.intercept('GET', '**/api/sports/?*', {
      count: 1,
      results: [{ id: 1, name: 'Shooting' }],
    }).as('sports')
    cy.intercept('GET', '**/api/competitionlevels/?*', {
      count: 1,
      results: [{ id: 2, name: 'Open' }],
    }).as('levels')
    cy.intercept('GET', '**/api/categories/?*', {
      count: 1,
      results: [{ id: 4, name: 'Women' }],
    }).as('categories')
    cy.intercept('GET', '**/api/competitiontypes/?*', {
      count: 1,
      results: [{ id: 3, name: 'Rifle' }],
    }).as('types')
    cy.intercept('GET', '**/api/resultlist/?*', {
      count: 1,
      page: 1,
      limit: 25,
      num_page: 1,
      results: [
        {
          id: 1,
          athlete,
          organization: 'ABC',
          category: 'W',
          result: '598',
          decimals: 0,
          competition: fakeCompetition,
        },
      ],
    }).as('results')
  })

  it('searches ranked results on a mobile viewport', () => {
    cy.viewport(390, 844)
    cy.appVisit('/statistics')
    // The only sport is selected without a choice.
    cy.location('search').should('eq', '?sport=1')
    cy.get('.sport-selection').should('not.exist')
    cy.checkAccessibility()
    cy.get('#stats-category').select('Women')
    cy.contains('button', 'Search').click()
    cy.wait('@results').its('request.url').should('include', 'category=4').and('include', 'sport=1')
    cy.contains('Ada Example').should('be.visible')
    cy.url().should('include', 'load=1')
  })

  it('loads results from a link on a wide viewport', () => {
    cy.viewport(1280, 800)
    cy.appVisit('/statistics?sport=1&load=1')
    cy.wait('@results')
    cy.contains('table', 'Test competition')
    // Competition and date columns are shown from 1024 px, as in the legacy table (992 px).
    cy.contains('th', 'Date').should('be.visible')
    cy.contains('a', 'Test competition')
      .should('be.visible')
      .should('have.attr', 'href')
      .and('include', 'competitions/1')
  })

  it('opens a saved legacy search with its description and highlighted scores', () => {
    cy.intercept('GET', '**/api/statisticslinks/?*', {
      count: 1,
      results: [
        {
          id: 8,
          group: 'Championships',
          name: 'Finals',
          description: 'Best results',
          highlight: 1,
          link: '?fields!=partial&sport=1&limit=25&division=2',
          permissions: { read: true, write: false },
        },
      ],
    }).as('links')
    cy.viewport(390, 844)
    cy.appVisit('/statistics')
    cy.contains('a', 'Saved statistics').click()
    cy.wait('@links')
    cy.contains('a', 'Finals').click()
    cy.wait('@results').its('request.url').should('include', 'division=2')
    cy.contains('Best results').should('be.visible')
    cy.get('tbody tr.highlighted-row').should('contain', '598')
    cy.get('tbody tr.highlighted-row').should(
      'have.css',
      'background-color',
      'rgba(25, 118, 210, 0.12)',
    )
    cy.get('[role="switch"][aria-label="Dark mode"]')
      .should('have.attr', 'aria-checked', 'false')
      .click()
      .should('have.attr', 'aria-checked', 'true')
    cy.get('body').should('have.class', 'body--dark')
    cy.get('tbody tr.highlighted-row').should(
      'have.css',
      'background-color',
      'rgba(144, 202, 249, 0.16)',
    )
    cy.location('pathname').should('match', /\/statistics\/links\/8$/)
  })

  it('lets staff save and delete a search in edit mode', () => {
    cy.intercept('GET', '**/api/users/current/', staffUser).as('staff')
    let saved = false
    cy.intercept('GET', '**/api/statisticslinks/?*', (req) => {
      req.reply({
        count: saved ? 1 : 0,
        results: saved
          ? [
              {
                id: 10,
                group: 'Group',
                name: 'Saved',
                link: '?sport=1&limit=25',
                permissions: { write: true },
              },
            ]
          : [],
      })
    }).as('links')
    cy.intercept('POST', '**/api/statisticslinks/', (req) => {
      expect(req.body.link).to.include('sport=1')
      expect(req.body.link).to.include('limit=25')
      saved = true
      req.reply({ statusCode: 201, body: { id: 10 } })
    }).as('save')
    cy.intercept('DELETE', '**/api/statisticslinks/10/', (req) => {
      saved = false
      req.reply({ statusCode: 204 })
    }).as('delete')
    cy.appVisit('/statistics?sport=1&load=1')
    cy.wait('@staff')
    cy.wait('@results')
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.contains('section', 'Save statistics').within(() => {
      cy.get('input').eq(0).type('Saved')
      cy.get('input').eq(1).type('Group')
      cy.contains('button', 'Save').click()
    })
    cy.wait('@save')
    cy.wait('@links')
    cy.contains('a', 'Saved').should('be.visible')
    cy.contains('button', 'Delete').click()
    cy.get('[role="dialog"]').contains('button', 'Delete').click()
    cy.wait('@delete')
    cy.wait('@links')
    cy.contains('No saved statistics are available.').should('be.visible')
  })

  it('lets staff update a saved link’s visibility and ordering', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', '**/api/users/current/', staffUser)
    let updated = {
      order: 10,
      public: true,
      name: 'Second',
      group: 'Group',
      description: '',
      highlight: null as number | null,
    }
    cy.intercept('GET', '**/api/statisticslinks/?*', (req) => {
      const links = [
        {
          id: 1,
          group: 'Group',
          name: 'First',
          link: '?sport=1',
          order: 0,
          public: true,
          permissions: { update: true, write: true },
        },
        {
          id: 2,
          group: updated.group,
          name: updated.name,
          link: '?sport=1',
          order: updated.order,
          public: updated.public,
          description: updated.description,
          highlight: updated.highlight,
          permissions: { update: true, write: true },
        },
      ]
      req.reply({ count: links.length, results: links.sort((a, b) => a.order - b.order) })
    }).as('links')
    cy.intercept('PATCH', '**/api/statisticslinks/2/', (req) => {
      expect(req.body).to.deep.equal({
        public: false,
        order: -1,
        name: 'Changed',
        group: 'New group',
        description: 'Updated',
        highlight: 2,
      })
      updated = req.body
      req.reply({ id: 2, ...updated })
    }).as('update')
    cy.appVisit('/statistics/links')
    cy.wait('@links')
    cy.get('.link-visibility').should('not.exist')
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.contains('li', 'Second').find('.link-visibility').should('contain', 'Public')
    cy.get('button[aria-label="Edit: Second"]').click()
    cy.get('form[aria-label="Edit: Second"]').within(() => {
      cy.get('[role="switch"]').click()
      cy.get('#statistics-link-name-2').clear().type('Changed')
      cy.get('#statistics-link-group-2').clear().type('New group')
      cy.get('#statistics-link-description-2').type('Updated')
      cy.get('#statistics-link-highlight-2').type('2')
      cy.get('#statistics-link-order-2').clear().type('-1')
      cy.contains('button', 'Save').click()
    })
    cy.wait('@update')
    cy.wait('@links')
    cy.get('.groups li > a').first().should('have.text', 'Changed')
    cy.contains('li', 'Changed').find('.link-visibility').should('contain', 'Hidden')
    cy.get('button[aria-label="Edit: Changed"]').click()
    cy.get('form[aria-label="Edit: Changed"]').within(() => {
      cy.get('[role="switch"]').should('have.attr', 'aria-checked', 'false')
      cy.get('#statistics-link-order-2').should('have.value', '-1')
      cy.get('#statistics-link-highlight-2').should('have.value', '2')
    })
  })

  it('lets staff start a new search from a saved link in edit mode', () => {
    cy.intercept('GET', '**/api/users/current/', staffUser).as('staff')
    cy.intercept('GET', '**/api/statisticslinks/?*', {
      count: 2,
      results: [
        {
          id: 1,
          group: 'Group',
          name: 'Women',
          link: '?fields!=partial&sport=1&category=4&limit=100&approved=1',
          permissions: { update: true, write: true },
        },
        {
          id: 2,
          group: 'Group',
          name: 'By gender',
          link: '?sport=1&category=4&gender=W',
          permissions: { update: true, write: true },
        },
      ],
    }).as('links')
    cy.appVisit('/statistics/links')
    cy.wait('@staff')
    cy.wait('@links')
    cy.get('button[aria-label="Use as base: Women"]').should('not.exist')
    cy.get('[role="switch"][aria-label="Edit mode"]').click()

    cy.get('button[aria-label="Use as base: By gender"]').click()
    cy.get('[role="dialog"]').should('contain', 'will be left out: gender')
    cy.checkAccessibility()
    cy.get('[role="dialog"]').contains('button', 'Cancel').click()
    cy.get('[role="dialog"]').should('not.exist')

    cy.get('button[aria-label="Use as base: Women"]').click()
    cy.location('pathname').should('match', /\/statistics$/)
    cy.location('search').should('not.include', 'load')
    cy.get('#stats-category').find('option:selected').should('have.text', 'Women')
    cy.contains('[role="checkbox"]', 'Approved results only').should(
      'have.attr',
      'aria-checked',
      'true',
    )
    cy.contains('.q-field', 'Results per page').should('contain', '100')
    cy.get('table').should('not.exist')
    cy.checkAccessibility()
  })

  it('shows categories selected from a link even below the visible rows', () => {
    cy.intercept('GET', '**/api/categories/?*', {
      count: 20,
      results: Array.from({ length: 20 }, (_, index) => ({
        id: index + 1,
        name: `Class ${index + 1}`,
      })),
    })
    cy.appVisit('/statistics?sport=1&category=17')
    const expectVisibleSelection = (background: string) => {
      cy.get('#stats-category option:checked').should(($option) => {
        expect($option).to.have.length(1).and.have.text('Class 17')
        const list = $option.parent()[0]!.getBoundingClientRect()
        const option = $option[0]!.getBoundingClientRect()
        expect(option.top).to.be.at.least(list.top)
        expect(option.bottom).to.be.at.most(list.bottom)
        expect(getComputedStyle($option[0]!).backgroundColor).to.equal(background)
      })
    }
    expectVisibleSelection('rgb(21, 101, 192)')
    cy.get('[role="switch"][aria-label="Dark mode"]').click()
    cy.get('body').should('have.class', 'body--dark')
    expectVisibleSelection('rgb(144, 202, 249)')
    cy.checkAccessibility()
  })
})
