import { fakeEvent } from '../../tests/fixtures/events'
import { fakeCompetition } from '../../tests/fixtures/competitions'
import { authenticatedUser, staffUser } from '../../tests/fixtures/users'

describe('Events', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/resultlist/?*', []).as('results')
    cy.intercept('GET', '**/api/competitionlayouts/?*', { count: 0, results: [] }).as('layout')
    cy.intercept('GET', '**/api/users/current/', { is_authenticated: false }).as('currentUser')
    cy.intercept('GET', '**/api/eventcontacts/?*', {
      count: 0,
      next: null,
      previous: null,
      results: [],
    }).as('contacts')
    cy.intercept('GET', '**/api/competitions/?*', {
      count: 0,
      results: [],
    }).as('competitions')
  })

  it('reloads event information and its related data in the selected language', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', '**/api/users/current/', authenticatedUser).as('signedInUser')
    cy.intercept('GET', '**/api/events/42/', (req) => {
      req.reply({
        ...fakeEvent,
        name: req.headers['accept-language'] === 'fi' ? 'Tapahtuma' : 'Test Event',
      })
    }).as('localizedEvent')
    cy.intercept('GET', '**/api/competitions/?*', (req) => {
      req.reply({
        count: 1,
        results: [
          {
            ...fakeCompetition,
            type_info: {
              ...fakeCompetition.type_info,
              name: req.headers['accept-language'] === 'fi' ? 'Kivääri' : 'Rifle',
            },
          },
        ],
      })
    }).as('localizedCompetitions')
    cy.intercept('GET', '**/api/eventcontacts/?*', { count: 0, results: [] }).as(
      'localizedContacts',
    )
    cy.appVisit('/events/42')
    cy.wait(['@signedInUser', '@localizedEvent', '@localizedCompetitions', '@localizedContacts'], {
      requestTimeout: 20000,
    })
    cy.get('nav').contains('Menu').click()
    cy.get('.q-menu [aria-label="FI Suomi"]').click()
    cy.wait(['@signedInUser', '@localizedEvent', '@localizedCompetitions', '@localizedContacts'], {
      requestTimeout: 20000,
    }).then((requests) => {
      for (const request of requests)
        expect(request.request.headers['accept-language']).to.equal('fi')
    })
    cy.contains('h1', 'Tapahtuma').should('be.visible')
    cy.get('.competition-table').should('contain.text', 'Kivääri')
  })

  it('loads event competitions using the backend visibility rules and retries pagination errors', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', '**/api/events/42/', fakeEvent).as('event')
    cy.intercept('GET', '**/api/competitions/?*', (req) => {
      if (req.query.page === '2') {
        req.reply({ statusCode: 403 })
      } else {
        req.reply({
          count: 101,
          results: [
            {
              id: 1,
              date_start: '2027-09-04',
              date_end: '2027-09-05',
              type_info: { name: 'Visible competition' },
              level_info: { name: 'Open' },
            },
          ],
        })
      }
    }).as('competitionPages')
    cy.appVisit('/events/42')
    cy.wait(['@currentUser', '@event'], { requestTimeout: 20000 })
    cy.wait('@competitionPages').then(({ request }) => {
      expect(request.query).to.include({ event: '42', limit: '100', page: '1' })
      expect(request.query).not.to.have.property('public')
    })
    cy.contains('Visible competition').should('be.visible')
    cy.contains('button', 'Next competitions').click()
    cy.wait('@competitionPages')
    cy.get('[role="alert"]').should('contain.text', 'Failed to load data')
    cy.intercept('GET', '**/api/competitions/?*', {
      count: 101,
      results: [
        {
          id: 2,
          date_start: '2027-09-06',
          date_end: '2027-09-06',
          type_info: { name: 'Second competition' },
          level_info: { name: 'Open' },
        },
      ],
    }).as('retryCompetitions')
    cy.get('[role="alert"]').contains('Retry').click()
    cy.wait('@retryCompetitions').its('request.query.page').should('eq', '2')
    cy.contains('Second competition').should('be.visible')
  })

  it('retries event loading and updates reused details when the route changes', () => {
    let attempts = 0
    cy.intercept('GET', '**/api/events/42/', (req) => {
      attempts++
      if (attempts === 1) req.reply({ statusCode: 500 })
      else req.reply(fakeEvent)
    }).as('event')
    cy.intercept('GET', '**/api/events/43/', {
      ...fakeEvent,
      id: 43,
      name: 'Another Event',
    }).as('nextEvent')
    cy.appVisit('/events/42')
    cy.wait(['@currentUser', '@event'], { requestTimeout: 20000 })
    cy.get('[role="alert"]').should('contain.text', 'Failed to load data')
    cy.get('[role="alert"]').contains('button', 'Retry').focus().type('{enter}')
    cy.wait('@event')
    cy.contains('h1', 'Test Event').should('be.visible')
    cy.wait('@competitions').its('request.query.event').should('eq', '42')
    cy.window().then((win) => {
      const base = String(Cypress.expose('APP_PUBLIC_PATH')).replace(/\/$/, '')
      win.history.pushState(win.history.state, '', `${base}/events/43`)
      win.dispatchEvent(new PopStateEvent('popstate', { state: win.history.state }))
    })
    cy.wait('@nextEvent')
    cy.contains('h1', 'Another Event').should('be.visible')
    cy.contains('h1', 'Test Event').should('not.exist')
    cy.wait('@competitions').its('request.query.event').should('eq', '43')
  })

  it('reflows full competition details without horizontal overflow', () => {
    const type = 'LongCompetitionType'.repeat(8)
    const level = 'LongCompetitionLevel'.repeat(8)
    cy.viewport(320, 800)
    cy.intercept('GET', '**/api/events/42/', fakeEvent).as('event')
    cy.intercept('GET', '**/api/competitions/?*', {
      count: 1,
      results: [
        {
          id: 1,
          date_start: '2027-09-04',
          date_end: '2027-09-05',
          type_info: { name: type },
          level_info: { name: level },
        },
      ],
    }).as('competitionPage')
    cy.intercept('GET', '**/api/competitions/1/', fakeCompetition).as('competitionDetail')
    cy.appVisit('/events/42')
    cy.wait(['@currentUser', '@event'], { requestTimeout: 20000 })
    cy.wait('@competitionPage')
    cy.get('.competition-table').within(() => {
      cy.get('thead th').contains('Date').should('not.be.visible')
      cy.get('.competition-mobile-date').should('be.visible').and('contain.text', '2027-09-04')
      cy.get('.competition-mobile-date').then(($date) => {
        expect($date[0]!.getBoundingClientRect().bottom).to.be.at.most(
          $date.next()[0]!.getBoundingClientRect().top,
        )
      })
      cy.get('.competition-type').should('contain.text', type)
      cy.get('.competition-mobile-level').should('be.visible').and('contain.text', level)
      cy.get('.competition-mobile-date .event-date')
        .should('have.length', 2)
        .each(($date) => {
          expect(getComputedStyle($date[0]!).whiteSpace).to.equal('nowrap')
          expect($date[0]!.getClientRects()).to.have.length(1)
        })
      cy.get('.q-table__middle').should(($table) => {
        expect($table[0]!.scrollWidth).to.be.at.most($table[0]!.clientWidth)
      })
    })
    cy.document()
      .its('documentElement')
      .should(($html) => {
        expect($html.scrollWidth).to.be.at.most($html.clientWidth)
      })
    cy.viewport(1200, 800)
    cy.get('.competition-table').within(() => {
      cy.get('thead th').contains('Date').should('be.visible')
      cy.get('.competition-mobile-date').should('not.be.visible')
      cy.get('.competition-mobile-level').should('not.be.visible')
      cy.get('.competition-level').should('be.visible').and('contain.text', level)
      cy.get('.q-table__middle').should(($table) => {
        expect($table[0]!.scrollWidth).to.be.at.most($table[0]!.clientWidth)
      })
    })
    cy.document()
      .its('documentElement')
      .should(($html) => {
        expect($html.scrollWidth).to.be.at.most($html.clientWidth)
      })
    cy.get('.competition-table tbody .competition-level').should(($cell) => {
      const box = $cell[0]!.getBoundingClientRect()
      const target = $cell[0]!.ownerDocument.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      )
      expect(target?.closest('a')?.getAttribute('href')).to.match(/\/competitions\/1$/)
    })
    cy.get('.competition-table tbody .competition-level').closest('tr').click('right')
    cy.wait('@competitionDetail')
    cy.contains('h1', 'Test competition').should('be.visible')
  })

  it('navigates by keyboard to competition information and back to the event', () => {
    cy.viewport(320, 800)
    cy.intercept('GET', '**/api/events/42/', fakeEvent).as('event')
    cy.intercept('GET', '**/api/competitions/?*', {
      count: 1,
      results: [fakeCompetition],
    }).as('competitionPage')
    cy.intercept('GET', '**/api/competitions/1/', fakeCompetition).as('competitionDetail')
    cy.appVisit('/events/42')
    cy.wait(['@currentUser', '@event'], { requestTimeout: 20000 })
    cy.wait('@competitionPage')
    cy.contains('a', '10m competition').focus()
    cy.press(Cypress.Keyboard.Keys.ENTER)
    cy.wait('@competitionDetail')
    cy.location('pathname').should(
      'eq',
      `${String(Cypress.expose('APP_PUBLIC_PATH')).replace(/\/$/, '')}/competitions/1`,
    )
    cy.title().should('eq', 'Competition | Kiti')
    cy.contains('h1', 'Test competition').should('be.visible')
    cy.contains('Competition description').should('be.visible')
    cy.contains('No results available.').should('be.visible')
    cy.get('dl').contains('a', 'Test Event').focus()
    cy.press(Cypress.Keyboard.Keys.ENTER)
    cy.wait('@event')
    cy.contains('h1', 'Test Event').should('be.visible')
    cy.wait('@competitionPage')
    cy.get('.competition-mobile-level').closest('tr').click('bottom')
    cy.wait('@competitionDetail')
    cy.contains('h1', 'Test competition').should('be.visible')
  })

  it('shows competition access errors and retries without hiding results availability', () => {
    cy.intercept('GET', '**/api/competitions/1/', { statusCode: 403 }).as('deniedCompetition')
    cy.appVisit('/competitions/1')
    cy.wait(['@currentUser', '@deniedCompetition'], { requestTimeout: 20000 })
    cy.get('[role="alert"]').should('contain.text', 'Failed to load data')
    cy.intercept('GET', '**/api/competitions/1/', {
      ...fakeCompetition,
      has_results: true,
    }).as('retryCompetition')
    cy.get('[role="alert"]').contains('button', 'Retry').click()
    cy.wait('@retryCompetition')
    cy.contains('h1', 'Test competition').should('be.visible')
    cy.contains('No results available.').should('be.visible')
  })

  it('displays paginated contacts for signed-in users and retries failures', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', '**/api/users/current/', authenticatedUser).as('signedInUser')
    cy.intercept('GET', '**/api/events/42/', fakeEvent).as('event')
    cy.intercept('GET', '**/api/eventcontacts/?*', (req) => {
      if (req.query.offset === '20') {
        req.reply({ statusCode: 403 })
      } else {
        req.reply({
          count: 21,
          next: 'next',
          previous: null,
          results: [
            {
              id: 1,
              event: 42,
              type: 'manager',
              first_name: 'Test',
              last_name: 'Person',
              email: 'test@example.test',
              phone: '123456789',
              athlete_info: null,
            },
          ],
        })
      }
    }).as('contactPages')
    cy.appVisit('/events/42')
    cy.wait(['@signedInUser', '@event'], { requestTimeout: 20000 })
    cy.wait('@contactPages')
      .its('request.query')
      .should('include', { event: '42', limit: '20', offset: '0' })
    cy.contains('Test Person').should('be.visible')
    cy.contains('Competition manager').should('be.visible')
    cy.contains('button', 'Next contacts').click()
    cy.wait('@contactPages')
    cy.get('[role="alert"]').should('contain.text', 'Failed to load data')
    cy.intercept('GET', '**/api/eventcontacts/?*', {
      count: 21,
      next: null,
      previous: 'previous',
      results: [
        {
          id: 2,
          event: 42,
          type: 'chiefjudge',
          first_name: 'Second',
          last_name: 'Person',
          athlete_info: null,
        },
      ],
    }).as('retryContacts')
    cy.get('[role="alert"]').contains('Retry').click()
    cy.wait('@retryContacts').its('request.query.offset').should('eq', '20')
    cy.contains('Second Person').should('be.visible')
    cy.contains('Chief judge').should('be.visible')
    cy.get('nav').contains('Menu').click()
    cy.get('.q-menu [aria-label="FI Suomi"]').click()
    cy.contains('Vastuuhenkilöt').should('be.visible')
    cy.contains('Päätuomari').should('be.visible')
  })

  it('does not request contacts for anonymous users', () => {
    cy.intercept('GET', '**/api/events/42/', fakeEvent).as('event')
    cy.appVisit('/events/42')
    cy.wait(['@currentUser', '@event'])
    cy.contains('Test Event').should('be.visible')
    cy.get('@contacts.all').should('have.length', 0)
    cy.contains('Contacts').should('not.exist')
  })

  it('creates an event from the list on a narrow screen', () => {
    cy.viewport(320, 800)
    cy.clearCookie('editMode')
    cy.intercept('GET', '**/api/users/current/', authenticatedUser).as('signedInUser')
    cy.intercept('GET', '**/api/events/?*', { count: 0, results: [] }).as('events')
    cy.intercept('GET', '**/api/organizations/?*', {
      count: 1,
      results: [fakeEvent.organization_info],
    }).as('managedOrganizations')
    cy.intercept('POST', '**/api/events/', (req) => {
      expect(req.body).to.include({
        organization: 1,
        name: 'New event',
        location: 'Helsinki',
        toc_agreement: true,
      })

      expect(req.body).not.to.have.property('public')
      expect(req.body).not.to.have.property('approved')
      req.reply({ statusCode: 201, body: { ...fakeEvent, name: 'New event' } })
    }).as('createEvent')
    cy.intercept('GET', '**/api/events/42/', { ...fakeEvent, name: 'New event' }).as('event')
    cy.appVisit('/events')
    cy.wait(['@signedInUser', '@events'])
    cy.contains('a', 'Create event').should('not.exist')
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.contains('a', 'Create event').focus()
    cy.press(Cypress.Keyboard.Keys.ENTER)
    cy.wait('@managedOrganizations').its('request.query').should('include', {
      own: 'true',
      historical: 'false',
    })
    cy.contains('label', 'Organisation').find('select').select('1')
    cy.contains('label', 'Name').find('input').type('New event')
    cy.contains('label', 'Location').find('input').type('Helsinki')
    cy.contains('label', 'Start date').find('input').type('2026-03-01')
    cy.contains('label', 'End date').find('input').type('2026-03-02')
    cy.document()
      .its('documentElement')
      .should(($html) => {
        expect($html.scrollWidth).to.be.at.most($html.clientWidth)
      })
    cy.contains('button', 'Save event').click()
    cy.wait(['@createEvent', '@event'])
    cy.location('pathname').should(
      'eq',
      `${String(Cypress.expose('APP_PUBLIC_PATH')).replace(/\/$/, '')}/events/42`,
    )
    cy.contains('h1', 'New event').should('be.visible')
  })

  it('adds and removes a contact on a narrow screen', () => {
    cy.viewport(320, 800)
    cy.setCookie('editMode', 'true')
    cy.intercept('GET', '**/api/users/current/', staffUser)
    cy.intercept('GET', '**/api/events/42/', { ...fakeEvent, locked: false }).as('event')
    cy.intercept('GET', '**/api/sports/?*', { count: 1, results: [{ id: 2, name: 'Rifle' }] })
    let contacts: object[] = []
    cy.intercept('GET', '**/api/eventcontacts/?*', (req) => {
      req.reply({ count: contacts.length, results: contacts })
    }).as('managedContacts')
    cy.intercept('POST', '**/api/eventcontacts/', (req) => {
      expect(req.body).to.include({
        event: 42,
        type: 'manager',
        first_name: 'Ada',
        last_name: 'Example',
      })
      contacts = [{ ...req.body, id: 1 }]
      req.reply({ statusCode: 201, body: contacts[0] })
    }).as('createContact')
    cy.intercept('DELETE', '**/api/eventcontacts/1/', (req) => {
      contacts = []
      req.reply({ statusCode: 204 })
    }).as('deleteContact')
    cy.appVisit('/events/42')
    cy.wait(['@event', '@managedContacts'])
    cy.contains('label', 'Role').should('not.exist')
    cy.contains('button', 'Add contact').click()
    cy.focused().should('have.prop', 'tagName', 'INPUT')
    cy.checkAccessibility()
    cy.contains('label', 'Role').find('select').select('manager')
    cy.contains('label', 'First name').find('input').type('Ada')
    cy.contains('label', 'Last name').find('input').type('Example')
    cy.contains('form', 'First name').contains('button', 'Add contact').click()
    cy.wait(['@createContact', '@managedContacts'])
    cy.contains('Ada Example').should('be.visible')
    cy.contains('Contact added.').should('be.visible')
    cy.contains('button', 'Close').click()
    cy.contains('label', 'Role').should('not.exist')
    cy.focused().should('contain.text', 'Add contact')
    cy.document()
      .its('documentElement')
      .should(($html) => {
        expect($html.scrollWidth).to.be.at.most($html.clientWidth)
      })
    cy.contains('button', 'Remove').click()
    cy.contains('fieldset', 'Confirm removal').contains('button', 'Remove').click()
    cy.wait(['@deleteContact', '@managedContacts'])
    cy.contains('Ada Example').should('not.exist')
  })

  it('creates a competition for an event', () => {
    cy.viewport(320, 800)
    cy.setCookie('editMode', 'true')
    cy.intercept('GET', '**/api/users/current/', staffUser)
    cy.intercept('GET', '**/api/events/42/', {
      ...fakeEvent,
      permissions: { update: true },
    }).as('event')
    cy.intercept('GET', '**/api/organizations/?*', {
      count: 1,
      results: [fakeEvent.organization_info],
    }).as('organizations')
    cy.intercept('GET', '**/api/sports/?*', { count: 1, results: [{ id: 1, name: 'Rifle' }] })
    cy.intercept('GET', '**/api/competitionlevels/?*', {
      count: 1,
      results: [{ id: 1, name: 'Open' }],
    })
    cy.intercept('GET', '**/api/competitiontypes/?*', {
      count: 1,
      results: [{ id: 1, name: '10m', layout: 3 }],
    }).as('types')
    cy.intercept('POST', '**/api/competitions/', (req) => {
      expect(req.body).to.include({ event: 42, organization: 1, type: 1, level: 1, layout: 3 })
      expect(req.body).not.to.have.property('public')
      expect(req.body).not.to.have.property('approved')
      req.reply({ statusCode: 201, body: fakeCompetition })
    }).as('createCompetition')
    cy.intercept('GET', '**/api/competitions/1/', fakeCompetition).as('competition')
    cy.appVisit('/events/42')
    cy.wait('@event')
    cy.contains('a', 'Add competition').click()
    cy.wait('@organizations')
    cy.contains('label', 'Sport').find('select').select('1')
    cy.wait('@types')
    cy.contains('label', 'Type').find('select').select('1')
    cy.contains('label', 'Level').find('select').select('1')
    cy.document()
      .its('documentElement')
      .should(($html) => {
        expect($html.scrollWidth).to.be.at.most($html.clientWidth)
      })
    cy.contains('button', 'Add competition').click()
    cy.wait(['@createCompetition', '@competition'])
    cy.contains('h1', fakeCompetition.name).should('be.visible')
    cy.location('pathname').should(
      'eq',
      `${String(Cypress.expose('APP_PUBLIC_PATH')).replace(/\/$/, '')}/competitions/1`,
    )
  })

  it('lets authorized users edit event details and handles validation failures', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', '**/api/users/current/', staffUser)
    cy.intercept('GET', '**/api/events/42/', {
      ...fakeEvent,
      permissions: { update: true },
    }).as('eventToEdit')
    cy.intercept('GET', '**/api/organizations/?*', {
      count: 1,
      results: [fakeEvent.organization_info],
    }).as('managedOrganizations')
    let attempts = 0
    cy.intercept('PATCH', '**/api/events/42/', (req) => {
      attempts++
      expect(req.body.name).to.equal('Updated event')
      expect(req.body).not.to.have.property('public')
      if (attempts === 1) req.reply({ statusCode: 400, body: { name: ['Invalid name'] } })
      else req.reply({ ...fakeEvent, name: 'Updated event', permissions: { update: true } })
    }).as('saveEvent')
    cy.appVisit('/events/42')
    cy.wait('@eventToEdit')
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.contains('a', 'Edit event').click()
    cy.wait('@managedOrganizations').its('request.query').should('include', {
      own: 'true',
      historical: 'false',
    })
    cy.contains('label', 'Name').find('input').clear().type('Updated event')
    cy.contains('button', 'Save event').click()
    cy.wait('@saveEvent')
    cy.get('[role="alert"]').should('contain.text', 'Invalid name')
    cy.contains('button', 'Save event').click()
    cy.wait('@saveEvent')
    cy.location('pathname').should('match', /\/events\/42$/)
  })

  it('links an event contact to the associated athlete profile', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', '**/api/users/current/', authenticatedUser)
    cy.intercept('GET', '**/api/events/42/', fakeEvent)
    cy.intercept('GET', '**/api/eventcontacts/?*', (req) => {
      if (req.query.athlete) {
        req.reply({ count: 0, results: [] })
      } else {
        req.reply({
          count: 2,
          results: [
            { id: 1, athlete: 7, type: 'manager', first_name: 'Ada', last_name: 'Example' },
            { id: 2, athlete: null, type: 'contact', first_name: 'Other', last_name: 'Person' },
          ],
        })
      }
    }).as('contactsWithAthletes')
    cy.intercept('GET', '**/api/athletes/7/', {
      id: 7,
      first_name: 'Ada',
      last_name: 'Example',
      organization: 1,
      organization_info: { id: 1, name: 'Club', abbreviation: 'C' },
      info: [],
    }).as('athleteProfile')
    cy.appVisit('/events/42')
    cy.wait('@contactsWithAthletes')
    cy.contains('.contact-item a', 'Ada Example')
      .should('be.visible')
      .and('have.attr', 'href')
      .and('match', /\/athletes\/7$/)
    cy.contains('.contact-item', 'Other Person').find('a').should('not.exist')
    cy.contains('.contact-item a', 'Ada Example').click()
    cy.wait('@athleteProfile')
    cy.location('pathname').should('match', /\/athletes\/7$/)
    cy.get('h1').should('contain.text', 'Ada Example')
  })

  it('uses responsive contact columns without horizontal overflow', () => {
    cy.viewport(1200, 800)
    cy.intercept('GET', '**/api/users/current/', authenticatedUser).as('signedInUser')
    cy.intercept('GET', '**/api/events/42/', fakeEvent).as('event')
    cy.intercept('GET', '**/api/eventcontacts/?*', {
      count: 3,
      results: [
        {
          id: 1,
          type: 'manager',
          first_name: 'First',
          last_name: 'Person',
          email: `${'long'.repeat(35)}@example.test`,
        },
        { id: 2, type: 'contact', first_name: 'Second', last_name: 'Person' },
        { id: 3, type: 'range', first_name: 'Third', last_name: 'Person' },
      ],
    }).as('contactPages')
    cy.appVisit('/events/42')
    cy.wait(['@signedInUser', '@event'], { requestTimeout: 20000 })
    cy.wait('@contactPages')

    for (const [width, columns] of [
      [1200, 3],
      [800, 2],
      [320, 1],
    ]) {
      cy.viewport(width!, 800)
      cy.get('.contact-list').should(($list) => {
        const list = $list[0]!
        const items = Array.from(list.querySelectorAll<HTMLElement>('.contact-item'))
        const bounds = items.map((item) => item.getBoundingClientRect())
        expect(items).to.have.length(3)
        expect(getComputedStyle(list).gridTemplateColumns.split(' ')).to.have.length(columns!)
        expect(list.scrollWidth).to.be.at.most(list.clientWidth)
        expect(list.ownerDocument.documentElement.scrollWidth).to.be.at.most(width!)
        if (columns! > 1) expect(bounds[1]!.left).to.be.greaterThan(bounds[0]!.right)
        else expect(bounds[1]!.top).to.be.greaterThan(bounds[0]!.bottom)
      })
    }
  })

  it('filters past, future and applied events for authenticated users', () => {
    cy.viewport(390, 844)
    cy.intercept('GET', '**/api/users/current/', authenticatedUser).as('signedInUser')
    cy.intercept('GET', '**/api/events/?*', {
      count: 1,
      next: null,
      previous: null,
      results: [{ ...fakeEvent, approved: false }],
    }).as('events')
    cy.appVisit('/events')
    cy.wait('@signedInUser')
    cy.wait('@events').then(({ request }) => {
      expect(request.query).to.include({ approved: 'true', ordering: '-date_start', page: '1' })
      expect(request.query.until).to.equal(new Date().toISOString().slice(0, 10))
    })
    cy.contains('button', 'Future').click().should('have.attr', 'aria-pressed', 'true')
    cy.wait('@events').then(({ request }) => {
      expect(request.query).to.include({ approved: 'true', ordering: 'date_start', page: '1' })
      expect(request.query.start).to.equal(new Date().toISOString().slice(0, 10))
    })
    cy.contains('.q-toggle', 'Show applied events').click()
    cy.wait('@events').then(({ request }) => {
      expect(request.query).not.to.have.property('approved')
      expect(request.query).to.include({ ordering: 'date_start', page: '1' })
    })
    cy.get('tbody tr').first().should('contain.text', 'Approved: No')
    cy.get('nav').contains('Menu').click()
    cy.get('.q-menu [aria-label="FI Suomi"]').click()
    cy.contains('Menneet').should('be.visible')
    cy.contains('Näytä anotut tapahtumat').should('be.visible')
  })

  it('shows the event location on laptop widths without horizontal overflow', () => {
    cy.intercept('GET', '**/api/events/?*', {
      count: 1,
      next: null,
      previous: null,
      results: [fakeEvent],
    }).as('events')
    cy.viewport(1280, 800)
    cy.appVisit('/events')
    cy.wait('@events')
    // Legacy showed the location from 768 px; Quasar's nearest breakpoint is 1024 px.
    cy.contains('th', 'Location').should('be.visible')
    cy.contains('td', fakeEvent.location).should('be.visible')
    cy.document().its('documentElement.scrollWidth').should('be.at.most', 1280)
    cy.viewport(1000, 800)
    cy.contains('th', 'Location').should('not.be.visible')
  })

  it('places intact dates above event names on narrow screens', () => {
    cy.viewport(320, 800)
    cy.intercept('GET', '**/api/events/?*', {
      count: 1,
      next: null,
      previous: null,
      results: [{ ...fakeEvent, date_start: '2027-09-04', date_end: '2027-09-05' }],
    }).as('events')
    cy.appVisit('/events')
    cy.wait(['@currentUser', '@events'])

    cy.get('thead th').contains('Date').should('not.be.visible')
    cy.get('tbody tr')
      .first()
      .within(() => {
        cy.get('td').first().should('not.be.visible')
        cy.get('.event-date-mobile').should('be.visible').and('contain.text', '2027-09-04')
        cy.get('.event-date-mobile').then(($date) => {
          expect($date[0]!.getBoundingClientRect().bottom).to.be.at.most(
            $date.siblings('a')[0]!.getBoundingClientRect().top,
          )
        })
        cy.get('.event-date-mobile').invoke('css', 'width', '120px')
        cy.get('.event-date-mobile .event-date')
          .should('have.length', 2)
          .then(($dates) => {
            const start = $dates[0]!
            const end = $dates[1]!
            expect(start.textContent).to.equal('2027-09-04')
            expect(end.textContent).to.equal('2027-09-05')
            expect(getComputedStyle(start).whiteSpace).to.equal('nowrap')
            expect(getComputedStyle(end).whiteSpace).to.equal('nowrap')
            expect(start.getClientRects()).to.have.length(1)
            expect(end.getClientRects()).to.have.length(1)
            expect(end.getBoundingClientRect().top).to.be.greaterThan(
              start.getBoundingClientRect().top,
            )
            expect(start.getBoundingClientRect().width).to.be.at.most(
              start.parentElement!.clientWidth,
            )
            expect(end.getBoundingClientRect().width).to.be.at.most(end.parentElement!.clientWidth)
          })
      })

    cy.viewport(599, 800)
    cy.get('.event-date-mobile').should('be.visible')
    cy.get('thead th').contains('Date').should('not.be.visible')
    cy.viewport(600, 800)
    cy.get('thead th').contains('Date').should('be.visible')
    cy.get('tbody tr')
      .first()
      .within(() => {
        cy.get('td').first().should('be.visible').and('contain.text', '2027-09-05')
        cy.get('.event-date-mobile').should('not.be.visible')
      })
  })

  it('navigates from the event list to event details', () => {
    cy.intercept('GET', '**/api/competitions/?*', {
      count: 1,
      results: [
        {
          id: 1,
          date_start: '2024-01-01',
          date_end: '2024-01-02',
          type_info: { name: '10m competition' },
          level_info: { name: 'Open' },
        },
      ],
    }).as('eventCompetitions')
    cy.intercept('GET', '**/api/events/?*', {
      count: 1,
      next: null,
      previous: null,
      results: [fakeEvent],
    }).as('events')
    cy.intercept('GET', '**/api/events/42/', fakeEvent).as('event')

    cy.appVisit('/events')
    cy.wait(['@currentUser', '@events'])
    cy.title().should('eq', 'Events | Kiti')
    cy.get('input[aria-label="Search"]').should('exist')
    cy.get('[role="switch"][aria-label="Dark mode"]').click()
    cy.contains('a', 'Test Event').should('have.css', 'text-decoration-line', 'underline')
    cy.contains('a', 'Test Event').then(($link) => {
      expect($link.css('color')).to.equal($link.parent().css('color'))
    })
    cy.contains('a', 'Test Event').focus()
    cy.press(Cypress.Keyboard.Keys.ENTER)
    cy.wait('@event')
    cy.wait('@eventCompetitions')
    cy.location('pathname').should(
      'eq',
      `${String(Cypress.expose('APP_PUBLIC_PATH')).replace(/\/$/, '')}/events/42`,
    )
    cy.get('h1').should('have.text', 'Test Event')
    cy.title().should('eq', 'Event | Kiti')
    cy.contains('Test Location').should('be.visible')
    cy.contains('10m competition').should('be.visible')
  })

  it('only shows public competition summaries and provides event website links', () => {
    cy.viewport(320, 800)
    const event = {
      ...fakeEvent,
      web_page: 'https://example.org/event',
      invitation: 'https://example.org/invitation',
      competitions: [
        { ...fakeEvent.competitions[0], public: true, type: 'Public competition' },
        { ...fakeEvent.competitions[1], public: false, type: 'Hidden competition' },
      ],
    }
    cy.intercept('GET', '**/api/events/?*', { count: 1, results: [event] }).as('events')
    cy.intercept('GET', '**/api/events/42/', event).as('event')
    cy.appVisit('/events')
    cy.wait(['@currentUser', '@events'])
    cy.contains('Public competition').should('be.visible')
    cy.contains('Hidden competition').should('not.exist')
    cy.contains('a', 'Test Event').click()
    cy.wait('@event')
    cy.contains('a', 'https://example.org/event').should(
      'have.attr',
      'href',
      'https://example.org/event',
    )
    cy.contains('a', 'https://example.org/invitation').should(
      'have.attr',
      'href',
      'https://example.org/invitation',
    )
  })

  it('names edit controls and exposes safety plan status', () => {
    cy.intercept('GET', '**/api/users/current/', staffUser).as('signedInUser')
    cy.intercept('GET', '**/api/events/42/', {
      ...fakeEvent,
      safety_plan: true,
      locked: false,
      permissions: { update: true },
    }).as('event')
    cy.appVisit('/events/42')
    cy.wait(['@signedInUser', '@event'])
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.get('[role="switch"][aria-label="Approved"]').should('exist')
    cy.get('[role="switch"][aria-label="Published"]').should('exist')
    cy.get('[role="switch"][aria-label="Locked"]').should('exist')
    cy.contains('.info-title', 'Safety plan').parent().should('contain.text', 'Yes')
  })

  it('does not show management details to an ordinary signed-in user', () => {
    cy.intercept('GET', '**/api/users/current/', authenticatedUser).as('signedInUser')
    const { notes: _notes, ...publicEvent } = fakeEvent
    cy.intercept('GET', '**/api/events/42/', {
      ...publicEvent,
      permissions: { update: false },
    }).as('event')
    cy.appVisit('/events/42')
    cy.wait(['@signedInUser', '@event'])
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.contains('.info-title', 'Safety plan').should('not.exist')
    cy.contains('.info-title', 'Notes').should('not.exist')
    cy.get('[role="switch"][aria-label="Approved"]').should('not.exist')
  })

  it('keeps denied updates unchanged and shows a translated permission error', () => {
    cy.intercept('GET', '**/api/users/current/', staffUser).as('signedInUser')
    cy.intercept('GET', '**/api/events/42/', {
      ...fakeEvent,
      locked: false,
      safety_plan: false,
      permissions: { update: true },
    }).as('event')
    cy.intercept('PATCH', '**/api/events/42/', { statusCode: 403 }).as('patch')
    cy.appVisit('/events/42')
    cy.wait(['@signedInUser', '@event'])
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.get('[role="switch"][aria-label="Approved"]').click()
    cy.wait('@patch')
    cy.get('[role="switch"][aria-label="Approved"]').should('have.attr', 'aria-checked', 'true')
    cy.contains('You do not have permission to update this event.').should('be.visible')
  })

  it('updates event status and optionally includes competitions', () => {
    cy.intercept('GET', '**/api/users/current/', {
      ...authenticatedUser,
      area_manager: [fakeEvent.organization],
    }).as('signedInUser')
    const event = { ...fakeEvent, locked: false, permissions: { update: true } }
    cy.intercept('GET', '**/api/events/42/', event).as('event')
    cy.intercept('PATCH', '**/api/events/42/', { ...event, approved: false }).as('patch')
    cy.appVisit('/events/42')
    cy.wait(['@signedInUser', '@event'])
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.get('[role="checkbox"][aria-label="Approved: Include competitions"]').click()
    cy.get('[role="switch"][aria-label="Approved"]').click()
    cy.wait('@patch').its('request.body').should('deep.equal', {
      id: 42,
      approved: false,
      include_competitions: true,
    })
    cy.get('[role="switch"][aria-label="Approved"]').should('have.attr', 'aria-checked', 'false')
  })

  it('shows event status read-only to an organizer without a matching manager role', () => {
    cy.intercept('GET', '**/api/users/current/', authenticatedUser).as('signedInUser')
    cy.intercept('GET', '**/api/events/42/', {
      ...fakeEvent,
      locked: false,
      safety_plan: true,
      permissions: { update: true },
    }).as('event')
    cy.appVisit('/events/42')
    cy.wait(['@signedInUser', '@event'])
    cy.get('[role="switch"][aria-label="Edit mode"]').click()
    cy.contains('.info-title', 'Approved').parent().should('contain.text', 'Yes')
    cy.get('[role="switch"][aria-label="Approved"]').should('not.exist')
    cy.get('[role="switch"][aria-label="Published"]').should('not.exist')
    cy.get('[role="switch"][aria-label="Locked"]').should('not.exist')
  })

  it('shows an error when the event list cannot be loaded', () => {
    cy.intercept('GET', '**/api/events/?*', { statusCode: 500, body: {} }).as('events')
    cy.appVisit('/events')
    cy.wait(['@currentUser', '@events'])
    cy.contains('Failed to load data').should('be.visible')
    cy.contains('Show applied events').should('not.exist')
    cy.intercept('GET', '**/api/events/?*', {
      count: 0,
      next: null,
      previous: null,
      results: [],
    }).as('retryEvents')
    cy.contains('button', 'Retry').click()
    cy.wait('@retryEvents')
    cy.contains('No events found').should('be.visible')
  })

  it('updates the page title when the language changes', () => {
    cy.intercept('GET', '**/api/events/?*', {
      count: 0,
      next: null,
      previous: null,
      results: [],
    }).as('events')
    cy.appVisit('/events')
    cy.wait(['@currentUser', '@events'])
    cy.get('.q-btn').contains('fi').click()
    cy.title().should('eq', 'Tapahtumat | Kiti')
  })
})
