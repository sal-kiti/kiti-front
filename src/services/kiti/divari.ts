import { api } from '@/boot/axios'
import type { components } from './divariSchema'

export type DivariCompetition = components['schemas']['DivariCompetition']
export type DivariResult = components['schemas']['DivariResult']
export type DivariSeason = components['schemas']['DivariSeason']
export type DivariSeasonResult = components['schemas']['DivariSeasonResult']
export type DivariBowType = components['schemas']['BowTypeEnum']
export type DivariResultInput = Omit<DivariResult, 'id' | 'permissions'>
export type DivariCompetitionInput = Omit<DivariCompetition, 'id' | 'permissions'>

type Paginated<T> = {
  count: number
  next?: string | null
  results: T[]
}

async function getAllPages<T>(
  endpoint: string,
  params: Record<string, string | number>,
): Promise<T[]> {
  const results: T[] = []

  async function fetchPage(page: number): Promise<T[]> {
    const response = await api.get<Paginated<T>>(endpoint, {
      params: { ...params, limit: 500, page },
    })
    const data = response.data
    if (data.results.length === 0 && (data.next || results.length < data.count)) {
      throw new Error(`Incomplete pagination for ${endpoint}`)
    }
    results.push(...data.results)
    if (data.next) {
      if (results.length >= data.count) throw new Error(`Incomplete pagination for ${endpoint}`)
      return fetchPage(page + 1)
    }
    if (results.length < data.count) throw new Error(`Incomplete pagination for ${endpoint}`)
    return results
  }

  return fetchPage(1)
}

export function getDivariSeasons() {
  return getAllPages<DivariSeason>('divari/seasons/', { ordering: '-date_start' })
}

export function getDivariCompetitions(dateStart: string, dateEnd: string) {
  return getAllPages<DivariCompetition>('divari/competitions/', {
    date_start: dateStart,
    date_end: dateEnd,
  })
}

export async function getDivariCompetition(id: number) {
  const { data } = await api.get<DivariCompetition>(`divari/competitions/${id}/`)
  return data
}

export function getDivariResults(competition: number) {
  return getAllPages<DivariResult>('divari/results/', { competition })
}

export function getDivariSeasonResults(season: number, bowType: DivariBowType) {
  return getAllPages<DivariSeasonResult>('divari/seasonresults/', {
    team__season: season,
    team__bow_type: bowType,
  })
}

export async function createDivariCompetition(input: DivariCompetitionInput) {
  const { data } = await api.post<DivariCompetition>('divari/competitions/', input)
  return data
}

export async function createDivariResult(input: DivariResultInput) {
  const { data } = await api.post<DivariResult>('divari/results/', input)
  return data
}

export async function updateDivariResult(id: number, input: DivariResultInput) {
  const { data } = await api.put<DivariResult>(`divari/results/${id}/`, input)
  return data
}

/** Recalculates derived results on the backend; the operation can modify every team in a season. */
export async function calculateDivariSeason(season: number) {
  const { data } = await api.post<{ season: number; calculated: string }>('divari/calculate', {
    season,
  })
  return data
}
