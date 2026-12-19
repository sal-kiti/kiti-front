import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeEvent } from '../fixtures/events'
import { authenticatedUser } from '../fixtures/users'

const { get, post, put, patch, remove } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  remove: vi.fn(),
}))

vi.mock('@/boot/axios', () => ({
  api: { get, post, put, patch, delete: remove },
}))

import eventsAPI from '@/services/kiti/events'
import { getCurrentUser } from '@/services/kiti/users'
import {
  getCompetition,
  getCompetitionLevels,
  getCompetitionTypes,
  getCompetitionLayout,
  getCompetitions,
  createCompetition,
  getSports,
  patchCompetitionStatus,
  patchCompetitionDetails,
} from '@/services/kiti/competitions'
import { fakeCompetition } from '../fixtures/competitions'
import {
  createImportedResult,
  getCompetitionRawResults,
  getCompetitionResults,
  getResult,
  patchResultStatus,
  deleteResult,
  updateResult,
} from '@/services/kiti/results'
import {
  getRecordLevels,
  getRecords,
  updateRecordStatus,
  deleteRecord,
} from '@/services/kiti/records'
import {
  createExternalAthlete,
  getAthlete,
  getAthleteResults,
  getAthletes,
  searchResultImportAthletes,
  createAthlete,
  updateAthlete,
} from '@/services/kiti/athletes'
import { getManagedOrganizations } from '@/services/kiti/info'
import {
  getCategories,
  getDivisions,
  getOrganizations,
  getStatistics,
  getStatisticsCompetitionTypes,
  getStatisticsLinks,
  createStatisticsLink,
  deleteStatisticsLink,
  updateStatisticsLink,
  getSavedStatistics,
  statisticsLinkQuery,
} from '@/services/kiti/statistics'

describe('Kiti services', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('patches competition details and propagates errors', async () => {
    patch.mockResolvedValueOnce({ data: fakeCompetition })
    await expect(patchCompetitionDetails(1, { name: 'Edited', level: 1 })).resolves.toEqual(
      fakeCompetition,
    )
    expect(patch).toHaveBeenCalledWith('competitions/1/', { name: 'Edited', level: 1 })
    patch.mockRejectedValueOnce(new Error('Forbidden'))
    await expect(patchCompetitionDetails(1, { name: 'Edited' })).rejects.toThrow('Forbidden')
  })

  it('fetches all managed nonhistorical organizations', async () => {
    get.mockResolvedValueOnce({ data: { count: 1, results: [{ id: 1 }] } })
    await expect(getManagedOrganizations()).resolves.toEqual([{ id: 1 }])
    expect(get).toHaveBeenCalledWith('organizations/', {
      params: { own: true, historical: false, limit: 500, offset: 0 },
    })
    get.mockResolvedValueOnce({ data: { count: 0, results: [] } })
    await getManagedOrganizations(true)
    expect(get).toHaveBeenLastCalledWith('organizations/', {
      params: { own: true, limit: 500, offset: 0 },
    })
  })

  it('lists, creates and deletes statistics links and propagates permission failures', async () => {
    const link = { id: 12, group: 'Group', name: 'Link', link: '?sport=1' }
    get.mockResolvedValueOnce({ data: { count: 1, results: [link] } })
    await expect(getStatisticsLinks()).resolves.toEqual([link])
    expect(get).toHaveBeenCalledWith('statisticslinks/', { params: { limit: 500, offset: 0 } })

    const payload = { group: 'Group', name: 'Link', link: '?sport=1' }
    post.mockResolvedValueOnce({ data: link })
    await expect(createStatisticsLink(payload)).resolves.toEqual(link)
    expect(post).toHaveBeenCalledWith('statisticslinks/', payload)

    remove.mockResolvedValueOnce({})
    await deleteStatisticsLink(12)
    expect(remove).toHaveBeenCalledWith('statisticslinks/12/')
    const error = new Error('Forbidden')
    remove.mockRejectedValueOnce(error)
    await expect(deleteStatisticsLink(12)).rejects.toBe(error)
  })

  it('updates visibility and order and propagates failures', async () => {
    const updated = { id: 12, public: false, order: -3 }
    patch.mockResolvedValueOnce({ data: updated })
    await expect(updateStatisticsLink(12, { public: false, order: -3 })).resolves.toEqual(updated)
    expect(patch).toHaveBeenCalledWith('statisticslinks/12/', { public: false, order: -3 })
    const error = new Error('Forbidden')
    patch.mockRejectedValueOnce(error)
    await expect(updateStatisticsLink(12, { order: 2 })).rejects.toBe(error)
  })

  it('preserves saved query parameters and requests only the result endpoint', async () => {
    const link = statisticsLinkQuery({ sport: 2, category: [3, 4], external: true, limit: 50 })
    const params = new URLSearchParams(link)
    expect(params.get('category')).toBe('3,4')
    expect(params.get('limit')).toBe('50')
    expect(params.get('external')).toBe('1')
    get.mockResolvedValueOnce({ data: { count: 0, page: 2, limit: 50, results: [] } })
    await getSavedStatistics(`${link}&division=1&page=9`, 2)
    const sent = get.mock.calls[0]![1].params as URLSearchParams
    expect(get.mock.calls[0]![0]).toBe('resultlist/')
    expect(sent.get('division')).toBe('1')
    expect(sent.get('page')).toBe('2')
    await expect(getSavedStatistics('https://example.test/', 1)).rejects.toThrow(
      'Invalid saved statistics query',
    )
    get.mockResolvedValueOnce({ data: [{ id: 1 }] })
    await expect(getSavedStatistics('?athlete=1', 1)).resolves.toMatchObject({
      count: 1,
      limit: 1,
      results: [{ id: 1 }],
    })
  })

  it('passes pagination and search parameters and returns the event list body', async () => {
    const data = { count: 1, next: null, previous: null, results: [fakeEvent] }
    get.mockResolvedValue({ data })
    const query = { limit: 10, page: 2, search: 'test' }

    await expect(eventsAPI.getEvents(query)).resolves.toEqual(data)
    expect(get).toHaveBeenCalledWith('events/', { params: query })
    await eventsAPI.getEvents()
    expect(get).toHaveBeenLastCalledWith('events/', { params: {} })
  })

  it('passes event identifiers and payloads to the corresponding API methods', async () => {
    const response = { data: fakeEvent }
    get.mockResolvedValue(response)
    post.mockResolvedValue(response)
    put.mockResolvedValue(response)
    patch.mockResolvedValue(response)
    remove.mockResolvedValue(response)
    const update = { id: fakeEvent.id, approved: true }

    await expect(eventsAPI.getEvent(42)).resolves.toBe(response)
    await expect(eventsAPI.createEvent(fakeEvent)).resolves.toBe(response)
    await expect(eventsAPI.updateEvent(42, fakeEvent)).resolves.toBe(response)
    await expect(eventsAPI.patchEvent(42, update)).resolves.toBe(response)
    await expect(eventsAPI.deleteEvent(42)).resolves.toBe(response)
    expect(get).toHaveBeenCalledWith('events/42/')
    expect(post).toHaveBeenCalledWith('events/', fakeEvent)
    expect(put).toHaveBeenCalledWith('events/42/', fakeEvent)
    expect(patch).toHaveBeenCalledWith('events/42/', update)
    expect(remove).toHaveBeenCalledWith('events/42/')
  })

  it('passes event contact pagination and returns the response body', async () => {
    const data = { count: 0, results: [] }
    get.mockResolvedValueOnce({ data })
    await expect(eventsAPI.getEventContacts({ event: 42, limit: 20, offset: 20 })).resolves.toEqual(
      data,
    )
    expect(get).toHaveBeenCalledWith('eventcontacts/', {
      params: { event: 42, limit: 20, offset: 20 },
    })
  })

  it('creates and removes event contacts and propagates permission failures', async () => {
    const contact = {
      event: 42,
      type: 'manager' as const,
      first_name: 'Ada',
      last_name: 'Example',
    }
    post.mockResolvedValueOnce({ data: { ...contact, id: 1 } })
    await expect(eventsAPI.createEventContact(contact)).resolves.toMatchObject({ id: 1 })
    expect(post).toHaveBeenCalledWith('eventcontacts/', contact)
    remove.mockResolvedValueOnce({})
    await eventsAPI.deleteEventContact(1)
    expect(remove).toHaveBeenCalledWith('eventcontacts/1/')
    remove.mockRejectedValueOnce(new Error('Forbidden'))
    await expect(eventsAPI.deleteEventContact(1)).rejects.toThrow('Forbidden')
  })

  it('requests a page of competitions for an event', async () => {
    const data = { count: 0, results: [] }
    get.mockResolvedValueOnce({ data })
    await expect(getCompetitions({ event: 42, limit: 100, page: 2 })).resolves.toEqual(data)
    expect(get).toHaveBeenCalledWith('competitions/', {
      params: { event: 42, limit: 100, page: 2 },
    })
  })

  it('creates a competition and propagates errors', async () => {
    const request = {
      name: 'Match',
      location: 'Helsinki',
      date_start: '2024-01-01',
      date_end: '2024-01-02',
      event: 42,
      organization: 1,
      type: 1,
      level: 1,
      layout: 3,
    }
    post.mockResolvedValueOnce({ data: fakeCompetition })
    await expect(createCompetition(request)).resolves.toEqual(fakeCompetition)
    expect(post).toHaveBeenCalledWith('competitions/', request)
    post.mockRejectedValueOnce(new Error('Forbidden'))
    await expect(createCompetition(request)).rejects.toThrow('Forbidden')
  })

  it('retrieves a competition by id and propagates errors', async () => {
    get.mockResolvedValueOnce({ data: fakeCompetition })
    await expect(getCompetition(1)).resolves.toEqual(fakeCompetition)
    expect(get).toHaveBeenCalledWith('competitions/1/')
    const error = new Error('Forbidden')
    get.mockRejectedValueOnce(error)
    await expect(getCompetition(1)).rejects.toBe(error)
  })

  it('retrieves unpaginated competition results including external athletes', async () => {
    get.mockResolvedValueOnce({ data: [] })
    await expect(getCompetitionResults(1)).resolves.toEqual([])
    expect(get).toHaveBeenCalledWith('resultlist/', {
      params: {
        competition: 1,
        external: 1,
        ordering: 'category,position',
        'fields!': 'competition',
      },
    })
    get.mockRejectedValueOnce(new Error('Forbidden'))
    await expect(getCompetitionResults(1)).rejects.toThrow('Forbidden')
  })

  it('patches result status and propagates permission failures', async () => {
    const updated = { id: 1, approved: true, public: true }
    patch.mockResolvedValueOnce({ data: updated })
    await expect(patchResultStatus(1, { approved: true })).resolves.toEqual(updated)
    expect(patch).toHaveBeenCalledWith('results/1/', { approved: true })
    const error = new Error('Forbidden')
    patch.mockRejectedValueOnce(error)
    await expect(patchResultStatus(1, { public: true })).rejects.toBe(error)
  })

  it('creates and updates imported results and fetches raw competition results', async () => {
    const result = { id: 8, competition: 1, category: 2 }
    const payload: Parameters<typeof createImportedResult>[0] = {
      competition: 1,
      category: 2,
      dry_run: true,
    }
    post.mockResolvedValueOnce({ data: result })
    await expect(createImportedResult(payload)).resolves.toEqual(result)
    expect(post).toHaveBeenCalledWith('results/', payload)

    put.mockResolvedValueOnce({ data: result })
    await expect(updateResult(8, payload)).resolves.toEqual(result)
    expect(put).toHaveBeenCalledWith('results/8/', payload)

    get.mockResolvedValueOnce({ data: { count: 1, results: [result] } })
    await expect(getCompetitionRawResults(1)).resolves.toEqual([result])
    expect(get).toHaveBeenLastCalledWith('results/', {
      params: { competition: 1, limit: 500, offset: 0 },
    })
  })

  it('fetches and deletes an individual result', async () => {
    const result = { id: 8, competition: 1, category: 2 }
    get.mockResolvedValueOnce({ data: result })
    await expect(getResult(8)).resolves.toEqual(result)
    expect(get).toHaveBeenCalledWith('results/8/')
    remove.mockResolvedValueOnce({})
    await expect(deleteResult(8)).resolves.toBeUndefined()
    expect(remove).toHaveBeenCalledWith('results/8/')
    const error = new Error('Forbidden')
    remove.mockRejectedValueOnce(error)
    await expect(deleteResult(8)).rejects.toBe(error)
  })

  it('patches competition status and propagates errors', async () => {
    patch.mockResolvedValueOnce({ data: fakeCompetition })
    await expect(patchCompetitionStatus(1, { locked: true })).resolves.toEqual(fakeCompetition)
    expect(patch).toHaveBeenCalledWith('competitions/1/', { locked: true })
    const error = new Error('Forbidden')
    patch.mockRejectedValueOnce(error)
    await expect(patchCompetitionStatus(1, { locked: false })).rejects.toBe(error)
  })

  it('serializes competition filter arrays as comma-separated values', async () => {
    get.mockResolvedValueOnce({ data: { count: 0, results: [] } })
    await getCompetitions({ level: [1, 2], sport: [3], type: [4, 5], page: 1 })
    expect(get).toHaveBeenCalledWith('competitions/', {
      params: { level: '1,2', sport: '3', type: '4,5', page: 1 },
    })
  })

  it('loads all competition level pages and reports incomplete pages or errors', async () => {
    get.mockResolvedValueOnce({ data: { count: 2, results: [{ id: 1 }] } })
    get.mockResolvedValueOnce({ data: { count: 2, results: [{ id: 2 }] } })
    await expect(getCompetitionLevels()).resolves.toEqual([{ id: 1 }, { id: 2 }])
    expect(get).toHaveBeenNthCalledWith(1, 'competitionlevels/', {
      params: { limit: 500, offset: 0 },
    })
    expect(get).toHaveBeenNthCalledWith(2, 'competitionlevels/', {
      params: { limit: 500, offset: 1 },
    })
    get.mockResolvedValueOnce({ data: { count: 1, results: [] } })
    await expect(getCompetitionLevels()).rejects.toThrow(
      'Incomplete pagination for competitionlevels/',
    )
    get.mockRejectedValueOnce(new Error('Forbidden'))
    await expect(getCompetitionLevels()).rejects.toThrow('Forbidden')
  })

  it('fetches paginated sports and sport-specific competition types', async () => {
    get.mockResolvedValueOnce({ data: { count: 1, results: [{ id: 1 }] } })
    get.mockResolvedValueOnce({ data: { count: 1, results: [{ id: 3 }] } })
    await expect(getSports()).resolves.toEqual([{ id: 1 }])
    await expect(getCompetitionTypes(1)).resolves.toEqual([{ id: 3 }])
    expect(get).toHaveBeenNthCalledWith(1, 'sports/', { params: { limit: 500, offset: 0 } })
    expect(get).toHaveBeenNthCalledWith(2, 'competitiontypes/', {
      params: { sport: 1, limit: 500, offset: 0 },
    })
  })

  it('fetches every layout page for the requested type', async () => {
    get.mockResolvedValueOnce({ data: { count: 2, results: [{ id: 1 }] } })
    get.mockResolvedValueOnce({ data: { count: 2, results: [{ id: 2 }] } })
    await expect(getCompetitionLayout(4)).resolves.toEqual([{ id: 1 }, { id: 2 }])
    expect(get).toHaveBeenNthCalledWith(1, 'competitionlayouts/', {
      params: { type: 4, limit: 500, offset: 0 },
    })
    expect(get).toHaveBeenNthCalledWith(2, 'competitionlayouts/', {
      params: { type: 4, limit: 500, offset: 1 },
    })
  })
  it('returns the current user body and propagates request failures', async () => {
    get.mockResolvedValueOnce({ data: authenticatedUser })
    await expect(getCurrentUser()).resolves.toEqual(authenticatedUser)
    expect(get).toHaveBeenCalledWith('users/current/')

    const error = new Error('request failed')
    get.mockRejectedValueOnce(error)
    await expect(eventsAPI.getEvents()).rejects.toBe(error)
    get.mockRejectedValueOnce(error)
    await expect(getCurrentUser()).rejects.toBe(error)
  })

  it('sends statistics filters as the backend expects', async () => {
    const data = { count: 0, page: 1, limit: 25, num_page: 0, results: [] }
    get.mockResolvedValue({ data })
    await expect(
      getStatistics({
        sport: 1,
        category: [2, 3],
        division: [7, 8],
        level: [4],
        type: [5],
        organization: [6],
        approved: true,
        trial: true,
        external: true,
        group_results: 2,
        gender: 'W',
        page: 3,
      }),
    ).resolves.toEqual(data)
    expect(get).toHaveBeenCalledWith('resultlist/', {
      params: {
        sport: 1,
        group_results: 2,
        gender: 'W',
        page: 3,
        'fields!': 'partial',
        category: '2,3',
        division: '7,8',
        level: '4',
        type: '5',
        organization: '6',
        approved: 1,
        trial: 1,
        external: 1,
      },
    })
    await getStatistics({ sport: 1 })
    expect(get).toHaveBeenLastCalledWith('resultlist/', {
      params: { sport: 1, 'fields!': 'partial' },
    })
  })

  it('loads statistics reference data with the supported filters', async () => {
    get.mockResolvedValue({ data: { count: 1, results: [{ id: 1 }] } })
    await getCategories(7)
    expect(get).toHaveBeenLastCalledWith('categories/', {
      params: { sport: 7, limit: 500, offset: 0 },
    })
    await getDivisions(7)
    expect(get).toHaveBeenLastCalledWith('divisions/', {
      params: { sport: 7, limit: 500, offset: 0 },
    })
    await getStatisticsCompetitionTypes(7)
    expect(get).toHaveBeenLastCalledWith('competitiontypes/', {
      params: { sport: 7, limit: 500, offset: 0 },
    })
    await getOrganizations()
    expect(get).toHaveBeenLastCalledWith('organizations/', {
      params: { external: false, historical: false, limit: 500, offset: 0 },
    })
  })

  it('requests athletes, an athlete and athlete results', async () => {
    get.mockResolvedValue({ data: 'x' })
    await expect(getAthletes({ search: 'ada', limit: 10, page: 2 })).resolves.toBe('x')
    expect(get).toHaveBeenLastCalledWith('athletes/', {
      params: { search: 'ada', limit: 10, page: 2 },
    })
    await getAthlete(5)
    expect(get).toHaveBeenLastCalledWith('athletes/5/')
    await getAthleteResults(5)
    expect(get).toHaveBeenLastCalledWith('resultlist/', { params: { athlete: 5 } })
  })

  it('creates and replaces athletes with the full payload', async () => {
    const payload = {
      sport_id: '1',
      first_name: 'Ada',
      last_name: 'Example',
      organization: 2,
      gender: 'W' as const,
    }
    post.mockResolvedValueOnce({ data: { id: 1 } })
    await expect(createAthlete(payload)).resolves.toEqual({ id: 1 })
    expect(post).toHaveBeenLastCalledWith('athletes/', payload)
    put.mockResolvedValueOnce({ data: { id: 5 } })
    await expect(updateAthlete(5, payload)).resolves.toEqual({ id: 5 })
    expect(put).toHaveBeenLastCalledWith('athletes/5/', payload)
  })

  it('searches and creates athletes for result imports', async () => {
    const athlete = { id: 5, first_name: 'Ada' }
    get.mockResolvedValueOnce({ data: { count: 1, results: [athlete] } })
    await expect(searchResultImportAthletes({ sport_id: '123' })).resolves.toEqual([athlete])
    expect(get).toHaveBeenCalledWith('athletes/', {
      params: { sport_id: '123', limit: 100 },
    })
    post.mockResolvedValueOnce({ data: athlete })
    const newAthlete = {
      first_name: 'Ada',
      last_name: 'Example',
      organization: 2,
      gender: 'U' as const,
    }
    await expect(createExternalAthlete(newAthlete)).resolves.toEqual(athlete)
    expect(post).toHaveBeenCalledWith('athletes/', newAthlete)
  })

  it('requests record levels and filtered records', async () => {
    get.mockResolvedValue({ data: { count: 0, results: [] } })
    await getRecordLevels()
    expect(get).toHaveBeenLastCalledWith('recordlevels/', { params: { limit: 500, offset: 0 } })
    await getRecords({
      sport: 1,
      level: 2,
      category: [3, 4],
      type: [5],
      approved: false,
      historical: false,
    })
    expect(get).toHaveBeenLastCalledWith('recordlist/', {
      params: {
        sport: 1,
        historical: false,
        level: 2,
        category: '3,4',
        type: '5',
        approved: false,
        limit: 500,
        offset: 0,
      },
    })
    await getRecords({ sport: 1, historical: true })
    expect(get).toHaveBeenLastCalledWith('recordlist/', {
      params: { sport: 1, historical: true, limit: 500, offset: 0 },
    })
    await getRecords({ approved: false })
    expect(get).toHaveBeenLastCalledWith('recordlist/', {
      params: { approved: false, limit: 500, offset: 0 },
    })
  })

  it('updates and deletes records and propagates permission failures', async () => {
    patch.mockResolvedValueOnce({ data: { id: 2, approved: true } })
    await expect(updateRecordStatus(2, { approved: true })).resolves.toEqual({
      id: 2,
      approved: true,
    })
    expect(patch).toHaveBeenCalledWith('records/2/', { approved: true })
    remove.mockResolvedValueOnce({})
    await deleteRecord(2)
    expect(remove).toHaveBeenCalledWith('records/2/')
    patch.mockRejectedValueOnce(new Error('Forbidden'))
    await expect(updateRecordStatus(2, { historical: true })).rejects.toThrow('Forbidden')
  })
})
