import { beforeEach, describe, expect, it, vi } from 'vitest'

const { get, post, put } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }))
vi.mock('@/boot/axios', () => ({ api: { get, post, put } }))

import {
  calculateDivariSeason,
  createDivariCompetition,
  createDivariResult,
  getDivariCompetition,
  getDivariCompetitions,
  getDivariResults,
  getDivariSeasonResults,
  getDivariSeasons,
  updateDivariResult,
} from '@/services/kiti/divari'

describe('Divari service', () => {
  beforeEach(() => {
    get.mockReset()
    post.mockReset()
    put.mockReset()
  })

  it('fetches all pages using page pagination and preserves filters', async () => {
    get
      .mockResolvedValueOnce({ data: { count: 2, next: 'next', results: [{ id: 1 }] } })
      .mockResolvedValueOnce({ data: { count: 2, next: null, results: [{ id: 2 }] } })
    expect(await getDivariSeasonResults(4, 'recurve')).toEqual([{ id: 1 }, { id: 2 }])
    expect(get).toHaveBeenNthCalledWith(1, 'divari/seasonresults/', {
      params: { team__season: 4, team__bow_type: 'recurve', limit: 500, page: 1 },
    })
    expect(get).toHaveBeenNthCalledWith(2, 'divari/seasonresults/', {
      params: { team__season: 4, team__bow_type: 'recurve', limit: 500, page: 2 },
    })
  })

  it('rejects incomplete pagination instead of returning partial data', async () => {
    get.mockResolvedValue({ data: { count: 2, next: null, results: [{ id: 1 }] } })
    await expect(getDivariSeasons()).rejects.toThrow('Incomplete pagination')
    get.mockResolvedValue({ data: { count: 2, next: 'next', results: [] } })
    await expect(getDivariSeasons()).rejects.toThrow('Incomplete pagination')
    get.mockResolvedValue({ data: { count: 1, next: 'next', results: [{ id: 1 }] } })
    await expect(getDivariSeasons()).rejects.toThrow('Incomplete pagination')
  })

  it('requests seasons, competitions and competition results with backend filters', async () => {
    get.mockResolvedValue({ data: { count: 0, results: [] } })
    await getDivariSeasons()
    expect(get).toHaveBeenLastCalledWith('divari/seasons/', {
      params: { ordering: '-date_start', limit: 500, page: 1 },
    })
    await getDivariCompetitions('2025-01-01', '2025-12-31')
    expect(get).toHaveBeenLastCalledWith('divari/competitions/', {
      params: { date_start: '2025-01-01', date_end: '2025-12-31', limit: 500, page: 1 },
    })
    await getDivariResults(7)
    expect(get).toHaveBeenLastCalledWith('divari/results/', {
      params: { competition: 7, limit: 500, page: 1 },
    })
    get.mockResolvedValue({ data: { id: 7 } })
    expect(await getDivariCompetition(7)).toEqual({ id: 7 })
    expect(get).toHaveBeenLastCalledWith('divari/competitions/7/')
  })

  it('writes results and competitions and recalculates through the backend', async () => {
    const competition = { organization: 'Example', date: '2025-01-01' }
    const result = {
      competition: 7,
      athlete: 'Athlete',
      bow_type: 'recurve' as const,
      target_type: '40' as const,
      result: 500,
    }
    post.mockResolvedValue({ data: { id: 1 } })
    put.mockResolvedValue({ data: { id: 2 } })
    expect(await createDivariCompetition(competition)).toEqual({ id: 1 })
    expect(post).toHaveBeenLastCalledWith('divari/competitions/', competition)
    await createDivariResult(result)
    expect(post).toHaveBeenLastCalledWith('divari/results/', result)
    expect(await updateDivariResult(2, result)).toEqual({ id: 2 })
    expect(put).toHaveBeenCalledWith('divari/results/2/', result)
    await calculateDivariSeason(4)
    expect(post).toHaveBeenLastCalledWith('divari/calculate', { season: 4 })
  })

  it('propagates backend permission and calculation errors', async () => {
    const error = new Error('Forbidden')
    post.mockRejectedValue(error)
    await expect(calculateDivariSeason(4)).rejects.toBe(error)
  })
})
