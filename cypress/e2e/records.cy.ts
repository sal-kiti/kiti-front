import { staffUser } from '../../tests/fixtures/users'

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
    // The only sport is selected without a choice.
    cy.location('search').should('eq', '?sport=1')
    cy.get('.sport-selection').should('not.exist')
    cy.checkAccessibility()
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

  it('loads the legacy unapproved-record URL without sport filters', () => {
    cy.appVisit('/records?approved=0')
    cy.wait('@records').its('request.url').should('include', 'approved=false')
    cy.contains('table', 'Record cup').should('be.visible')
  })

  it('sorts records by result using the table header controls', () => {
    cy.intercept('GET', '**/api/recordlist/?*', {
      count: 3,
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
            athlete: { id: 1 },
            first_name: 'Ada',
            last_name: 'Example',
            organization: 'ABC',
            result: '100',
            decimals: 0,
            team_members: [],
            competition: { id: 7, name: 'Record cup', type_info: { name: 'Rifle' } },
          },
        },
        {
          id: 2,
          type: 3,
          category: 'W',
          approved: true,
          historical: false,
          date_start: '2024-01-01',
          partial_result: null,
          result: {
            athlete: { id: 2 },
            first_name: 'Bea',
            last_name: 'Example',
            organization: 'ABC',
            result: '9',
            decimals: 0,
            team_members: [],
            competition: { id: 7, name: 'Record cup', type_info: { name: 'Rifle' } },
          },
        },
        {
          id: 3,
          type: 3,
          category: 'W',
          approved: true,
          historical: false,
          date_start: '2024-01-01',
          partial_result: null,
          result: {
            athlete: { id: 3 },
            first_name: 'Cy',
            last_name: 'Example',
            organization: 'ABC',
            result: '40',
            decimals: 0,
            team_members: [],
            competition: { id: 7, name: 'Record cup', type_info: { name: 'Rifle' } },
          },
        },
      ],
    }).as('sortedRecords')

    cy.appVisit('/records?sport=1&load=1')
    cy.wait('@sortedRecords')
    cy.contains('th button', 'Result').click()
    cy.get('tbody tr td:nth-child(2)').then(($cells) => {
      expect([...$cells].map((cell) => cell.textContent?.trim())).to.deep.equal(['9', '40', '100'])
    })
    cy.contains('th button', 'Result').click()
    cy.get('tbody tr td:nth-child(2)').then(($cells) => {
      expect([...$cells].map((cell) => cell.textContent?.trim())).to.deep.equal(['100', '40', '9'])
    })
  })

  it('lets staff confirm a preliminary record in edit mode', () => {
    let approved = false
    cy.intercept('GET', '**/api/users/current/', staffUser).as('staff')
    cy.intercept('GET', '**/api/recordlist/?*', (request) => {
      request.reply({
        count: approved ? 0 : 1,
        results: approved
          ? []
          : [
              {
                id: 1,
                type: 3,
                level: 'SE',
                category: 'W',
                approved: false,
                historical: false,
                permissions: { update: true },
                date_start: '2024-01-01',
                partial_result: null,
                result: {
                  athlete: { id: 1 },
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
      })
    }).as('preliminaryRecords')
    cy.intercept('PATCH', '**/api/records/1/', (request) => {
      expect(request.body).to.deep.equal({ approved: true })
      approved = true
      request.reply({ id: 1, approved: true })
    }).as('approve')
    cy.viewport(390, 844)
    cy.appVisit('/records')
    cy.wait('@staff')
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.contains('button', 'Show all preliminary records').click()
    cy.url().should('include', 'approved=0')
    cy.wait('@preliminaryRecords').its('request.url').should('include', 'approved=false')
    cy.contains('button', 'Confirm').click()
    cy.wait('@approve')
    cy.wait('@preliminaryRecords')
    cy.contains('No records found.').should('be.visible')
  })
})
