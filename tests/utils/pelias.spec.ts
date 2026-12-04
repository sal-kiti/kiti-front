import { describe, expect, it } from 'vitest'
import { peliasScoresToRows } from '@/utils/pelias'
import type { PeliasScore } from '@/services/pelias'

const score: PeliasScore = {
  category_name: 'Junior',
  member_lastname: 'Example',
  member_firstname: 'Ada',
  member_sportti_id: 123,
  percentage: '95.5',
  rank: 4,
  region: 'FIN',
  club_shortname: 'ABC',
}

describe('peliasScoresToRows', () => {
  it('maps categories, overall and category ranks, and foreign organizations', () => {
    const rows = peliasScoresToRows([
      score,
      { ...score, rank: 5 },
      { ...score, category_name: 'Lady', region: 'SWE', member_sportti_id: null },
      { ...score, member_sportti_id: 0 },
      { ...score, category_name: 'Other' },
      { ...score, category_name: 'Super Junior' },
      { ...score, category_name: 'Senior' },
      { ...score, category_name: 'Super Senior' },
      {
        category_name: 'Unknown',
        member_lastname: 'Absent',
        member_firstname: 'Id',
        percentage: '80',
        rank: 1,
        club_shortname: 'DEF',
      },
    ])
    expect(rows.map((item) => [item.category, item.position])).toEqual([
      ['J', '1'],
      ['J', '2'],
      ['L', '1'],
      ['J', '3'],
      ['Y', '1'],
      ['JJ', '1'],
      ['S', '1'],
      ['SS', '1'],
      ['Y', '2'],
    ])
    expect(rows[0]).toMatchObject({
      sport_id: '123',
      position_pre: '4',
      organization: 'ABC',
      elimination_category: 'Y',
    })
    expect(rows[2]).toMatchObject({ sport_id: '', organization: 'SWE' })
    expect(rows[3]).toMatchObject({ sport_id: '', organization: 'ABC' })
    expect(rows[8]).toMatchObject({ sport_id: '', organization: 'DEF' })
  })
})
