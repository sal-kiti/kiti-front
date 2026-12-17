import { cellValue, type ResultImportRow } from '@/utils/resultImport'
import { readFirstSheetRows } from '@/utils/spreadsheet'

const siusHeaders: Record<string, string[]> = {
  rank: ['Rank', 'Sija'],
  sport_id: ['Bib No', 'Amp.  nro', 'Amp. nro'],
  category: ['Category'],
  name: ['Name', 'Nimi'],
  organization: ['Nation', 'Nat', 'Seura', 'Nation/Team', 'NOC'],
  total: ['Total'],
  remarks: ['Remarks', 'Huomio'],
  subtotal: ['Sub Total', 'Väli tulos'],
  series: ['Series', 'Sarjat'],
  position: ['Position', 'Asento'],
}

function findHeaderIndex(row: unknown[], choices: string[]): number | undefined {
  const index = row.findIndex((value) => choices.includes(cellValue(value)))
  return index < 0 ? undefined : index
}

type SiusIndexes = Partial<Record<keyof typeof siusHeaders, number>>

function findSiusHeaderRow(rows: unknown[][]) {
  return rows.findIndex((row) => row.length > 1 && siusHeaders.rank!.includes(cellValue(row[1])))
}

function getSiusIndexes(columns: unknown[]): SiusIndexes {
  return Object.fromEntries(
    Object.entries(siusHeaders).flatMap(([key, choices]) => {
      const index = findHeaderIndex(columns, choices)
      return index === undefined ? [] : [[key, index]]
    }),
  )
}

function getPartialColumns(
  rows: unknown[][],
  headerRow: number,
  indexes: SiusIndexes,
  rankIndex: number,
): Map<string, number> {
  const partialColumns = new Map<string, number>()
  const secondHeader = rows[headerRow + 1]
  if (indexes.series === undefined || !secondHeader || cellValue(secondHeader[rankIndex])) {
    return partialColumns
  }
  for (let index = indexes.series; index < secondHeader.length; index++) {
    const name = cellValue(secondHeader[index])
    if (name) partialColumns.set(name, index)
  }
  return partialColumns
}

function resultLineCount(
  rows: unknown[][],
  rowIndex: number,
  rankIndex: number,
  sportIdIndex: number | undefined,
  nameIndex: number | undefined,
) {
  for (let offset = 1; offset < rows.length - rowIndex; offset++) {
    const next = rows[rowIndex + offset]!
    const beginsNextResult =
      cellValue(next[rankIndex]) ||
      (sportIdIndex !== undefined && cellValue(next[sportIdIndex])) ||
      (nameIndex !== undefined && cellValue(next[nameIndex]))
    if (beginsNextResult) return offset
  }
  return 1
}

function copySiusField(
  result: ResultImportRow,
  key: string,
  row: unknown[],
  index: number | undefined,
) {
  if (index !== undefined && cellValue(row[index])) result[key] = cellValue(row[index])
}

function copySiusAthleteName(
  result: ResultImportRow,
  row: unknown[],
  nameIndex: number | undefined,
) {
  if (nameIndex === undefined) return
  const [lastName, ...firstName] = cellValue(row[nameIndex]).split(/\s+/)
  if (lastName) result.last_name = lastName
  if (firstName.length) result.first_name = firstName.join(' ')
}

function positionFromStance(stance: string): 'kneel' | 'prone' | 'stand' | null {
  if (stance === 'kneeling' || stance === 'polvi') return 'kneel'
  if (stance === 'prone' || stance === 'makuu') return 'prone'
  if (stance === 'standing' || stance === 'pysty') return 'stand'
  return null
}

function copyPartialValues(
  result: ResultImportRow,
  row: unknown[],
  offset: number,
  partialColumns: Map<string, number>,
  positionName?: string,
) {
  for (const [name, column] of partialColumns) {
    const value = cellValue(row[column])
    if (!value) continue
    if (positionName) {
      result[`${positionName}-${name}`] = value
    } else {
      const order = Number(name) + offset * partialColumns.size
      result[`part-${Number.isFinite(order) ? order : name}`] = value
    }
  }
}

function copySiusResultLine(
  result: ResultImportRow,
  row: unknown[],
  offset: number,
  indexes: SiusIndexes,
  partialColumns: Map<string, number>,
) {
  if (indexes.total !== undefined && cellValue(row[indexes.total])) {
    const [score, xCount] = cellValue(row[indexes.total]).split('-')
    result.result = score!.trim()
    if (xCount) result['x-1'] = xCount.split('x')[0]!.trim()
  }
  if (indexes.subtotal !== undefined && cellValue(row[indexes.subtotal])) {
    result[`psum-${offset + 1}`] = cellValue(row[indexes.subtotal])
  }
  if (indexes.position === undefined) {
    copyPartialValues(result, row, offset, partialColumns)
    return
  }
  const positionName = positionFromStance(cellValue(row[indexes.position]).toLowerCase())
  if (!positionName) return
  copyPartialValues(result, row, offset, partialColumns, positionName)
  if (indexes.subtotal !== undefined && cellValue(row[indexes.subtotal])) {
    result[`${positionName[0]}sum-1`] = cellValue(row[indexes.subtotal])
  }
}

export function parseSiusRows(rows: unknown[][]): ResultImportRow[] {
  const headerRow = findSiusHeaderRow(rows)
  if (headerRow < 0) return []
  const columns = rows[headerRow]!
  const indexes = getSiusIndexes(columns)
  const rankIndex = indexes.rank
  if (rankIndex === undefined) return []
  const partialColumns = getPartialColumns(rows, headerRow, indexes, rankIndex)
  const parsed: ResultImportRow[] = []
  for (let rowIndex = headerRow + 1; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex]!
    const position = Number.parseInt(cellValue(row[rankIndex]), 10)
    if (!Number.isInteger(position) || position < 1) continue
    const resultLines = resultLineCount(rows, rowIndex, rankIndex, indexes.sport_id, indexes.name)
    const result: ResultImportRow = { position: String(position) }
    copySiusField(result, 'sport_id', row, indexes.sport_id)
    copySiusField(result, 'category', row, indexes.category)
    copySiusField(result, 'organization', row, indexes.organization)
    copySiusField(result, 'info', row, indexes.remarks)
    copySiusAthleteName(result, row, indexes.name)
    for (let offset = 0; offset < resultLines; offset++) {
      copySiusResultLine(result, rows[rowIndex + offset]!, offset, indexes, partialColumns)
    }
    parsed.push(result)
  }
  return parsed
}

export async function readSiusFile(file: File): Promise<ResultImportRow[]> {
  return parseSiusRows(await readFirstSheetRows(file, 'The CSV file has no data.'))
}
