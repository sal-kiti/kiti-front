import axios from 'axios'

export interface PeliasCompetition {
  id: number
  name: string
  location: string
  enddate: string
  club_shortname: string
  discipline_id: number
}

export interface PeliasDivision {
  id: number
  name: string
}

export interface PeliasDiscipline {
  id: number
  name: string
}

export interface PeliasScore {
  category_name: string
  member_lastname: string
  member_firstname: string
  member_sportti_id?: string | number | null
  percentage: string | number
  rank: string | number
  region?: string | null
  club_shortname: string
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function competition(value: unknown): value is PeliasCompetition {
  return (
    object(value) &&
    Number.isSafeInteger(value.id) &&
    typeof value.name === 'string' &&
    typeof value.location === 'string' &&
    typeof value.enddate === 'string' &&
    typeof value.club_shortname === 'string' &&
    Number.isSafeInteger(value.discipline_id)
  )
}

function named(value: unknown): value is PeliasDivision {
  return object(value) && Number.isSafeInteger(value.id) && typeof value.name === 'string'
}

function score(value: unknown): value is PeliasScore {
  return (
    object(value) &&
    typeof value.category_name === 'string' &&
    typeof value.member_lastname === 'string' &&
    typeof value.member_firstname === 'string' &&
    (value.member_sportti_id === undefined ||
      typeof value.member_sportti_id === 'string' ||
      typeof value.member_sportti_id === 'number' ||
      value.member_sportti_id === null) &&
    (typeof value.percentage === 'string' || typeof value.percentage === 'number') &&
    (typeof value.rank === 'string' || typeof value.rank === 'number') &&
    (value.region === undefined || typeof value.region === 'string' || value.region === null) &&
    typeof value.club_shortname === 'string'
  )
}

async function request(path: string): Promise<unknown> {
  const base = import.meta.env.VITE_APP_PELIAS_API_URL
  if (!base) throw new Error('Pelias API URL is not configured')
  const url = new URL(path, base.endsWith('/') ? base : `${base}/`)
  if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Invalid Pelias API URL')
  const { data } = await axios.get<unknown>(url.href, { withCredentials: false })
  if (!object(data) || !('data' in data)) throw new Error('Invalid Pelias response')
  return data.data
}

async function list<T>(path: string, guard: (value: unknown) => value is T): Promise<T[]> {
  const data = await request(path)
  if (!Array.isArray(data) || !data.every(guard)) throw new Error('Invalid Pelias response')
  return data
}

export function getPeliasCompetitions(year: number) {
  return list(`competitions/${year}`, competition)
}

export function getPeliasDivisions(id: number) {
  return list(`competition_divisions/${id}`, named)
}

export async function getPeliasDiscipline(id: number): Promise<PeliasDiscipline> {
  const data = await request(`discipline/${id}`)
  if (!named(data)) throw new Error('Invalid Pelias discipline')
  return data
}

export function getPeliasScores(competitionId: number, divisionId: number) {
  return list(`competition_division_matchscores/${competitionId}/${divisionId}`, score)
}
