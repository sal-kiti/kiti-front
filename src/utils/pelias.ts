import type { PeliasScore } from '@/services/pelias'
import type { ResultImportRow } from '@/utils/resultImport'

const categories: Record<string, string> = {
  Junior: 'J',
  'Super Junior': 'JJ',
  Lady: 'L',
  Senior: 'S',
  'Super Senior': 'SS',
}

/** Pelias ranks are ordered overall; Kiti also needs a rank within each category. */
export function peliasScoresToRows(scores: PeliasScore[]): ResultImportRow[] {
  const ranks = new Map<string, number>()
  return scores.map((score) => {
    const category = categories[score.category_name] ?? 'Y'
    const rank = (ranks.get(category) ?? 0) + 1
    ranks.set(category, rank)
    return {
      category,
      elimination_category: 'Y',
      last_name: score.member_lastname,
      first_name: score.member_firstname,
      sport_id: score.member_sportti_id == null ? '' : String(score.member_sportti_id),
      result: String(score.percentage),
      organization: score.region && score.region !== 'FIN' ? score.region : score.club_shortname,
      position_pre: String(score.rank),
      position: String(rank),
    }
  })
}
