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
  getSports,
  patchCompetitionStatus,
} from '@/services/kiti/competitions'
import { fakeCompetition } from '../fixtures/competitions'
import { getCompetitionResults } from '@/services/kiti/results'
import { getRecordLevels, getRecords } from '@/services/kiti/records'
import { getAthlete, getAthleteResults, getAthletes } from '@/services/kiti/athletes'
import {
  getCategories,
  getOrganizations,
  getStatistics,
  getStatisticsCompetitionTypes,
} from '@/services/kiti/statistics'

describe('Kiti services', () => {
  beforeEach(() => {
    vi.resetAllMocks()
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

  it('requests a page of competitions for an event', async () => {
    const data = { count: 0, results: [] }
    get.mockResolvedValueOnce({ data })
    await expect(getCompetitions({ event: 42, limit: 100, page: 2 })).resolves.toEqual(data)
    expect(get).toHaveBeenCalledWith('competitions/', {
      params: { event: 42, limit: 100, page: 2 },
    })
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
        level: [4],
        type: [5],
        organization: [6],
        approved: true,
        trial: true,
        external: true,
        group_results: 2,
        page: 3,
      }),
    ).resolves.toEqual(data)
    expect(get).toHaveBeenCalledWith('resultlist/', {
      params: {
        sport: 1,
        group_results: 2,
        page: 3,
        'fields!': 'partial',
        category: '2,3',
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
  })
})
