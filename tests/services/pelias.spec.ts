import { afterEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'
import {
  getPeliasCompetitions,
  getPeliasDiscipline,
  getPeliasDivisions,
  getPeliasScores,
} from '@/services/pelias'

vi.mock('axios', () => ({ default: { get: vi.fn() } }))
const get = vi.mocked(axios.get)
const competition = {
  id: 1,
  name: 'Match',
  location: 'Helsinki',
  enddate: '2025-01-01',
  club_shortname: 'ABC',
  discipline_id: 2,
}
const score = {
  category_name: 'Junior',
  member_firstname: 'Ada',
  member_lastname: 'Example',
  member_sportti_id: 123,
  percentage: '90',
  rank: 1,
  region: 'FIN',
  club_shortname: 'ABC',
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetAllMocks()
})

describe('Pelias client', () => {
  it('requests the documented endpoints without credentials', async () => {
    vi.stubEnv('VITE_APP_PELIAS_API_URL', 'https://pelias.example/api')
    get.mockResolvedValueOnce({ data: { data: [competition] } })
    await expect(getPeliasCompetitions(2025)).resolves.toEqual([competition])
    expect(get).toHaveBeenLastCalledWith('https://pelias.example/api/competitions/2025', {
      withCredentials: false,
    })
    get.mockResolvedValueOnce({ data: { data: [{ id: 3, name: 'Open' }] } })
    await getPeliasDivisions(1)
    expect(get).toHaveBeenLastCalledWith('https://pelias.example/api/competition_divisions/1', {
      withCredentials: false,
    })
    get.mockResolvedValueOnce({ data: { data: { id: 2, name: 'IPSC' } } })
    await getPeliasDiscipline(2)
    get.mockResolvedValueOnce({ data: { data: [score] } })
    await expect(getPeliasScores(1, 3)).resolves.toEqual([score])
    expect(get).toHaveBeenLastCalledWith(
      'https://pelias.example/api/competition_division_matchscores/1/3',
      { withCredentials: false },
    )
  })

  it('accepts scores without optional organization or athlete identifiers', async () => {
    vi.stubEnv('VITE_APP_PELIAS_API_URL', 'https://pelias.example/api')
    const optionalScore = {
      category_name: score.category_name,
      member_firstname: score.member_firstname,
      member_lastname: score.member_lastname,
      percentage: score.percentage,
      rank: score.rank,
      club_shortname: score.club_shortname,
    }
    get.mockResolvedValueOnce({ data: { data: [optionalScore] } })

    await expect(getPeliasScores(1, 3)).resolves.toEqual([optionalScore])
  })

  it('rejects missing configuration and malformed responses', async () => {
    vi.stubEnv('VITE_APP_PELIAS_API_URL', '')
    await expect(getPeliasCompetitions(2025)).rejects.toThrow('not configured')
    vi.stubEnv('VITE_APP_PELIAS_API_URL', 'https://pelias.example/api/')
    get.mockResolvedValueOnce({ data: { data: [{}] } })
    await expect(getPeliasCompetitions(2025)).rejects.toThrow('Invalid Pelias response')
    get.mockResolvedValueOnce({ data: { data: {} } })
    await expect(getPeliasDiscipline(1)).rejects.toThrow('Invalid Pelias discipline')
  })
})
