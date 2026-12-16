import * as XLSX from 'xlsx'

export type ResultImportRow = Record<string, string>

function cellValue(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value).trim()
  }
  if (value instanceof Date) return value.toISOString()
  return ''
}

function normalizeHeader(value: unknown, resultTypes: string[], headers: string[]): string {
  const name = cellValue(value).replace(/\s/g, '_').toLowerCase()
  if (name === 'final_category') return 'elimination_category'
  if (
    resultTypes.some((resultType) => resultType.toLowerCase() === name) &&
    !headers.includes(`${name}-1`)
  ) {
    return `${name}-1`
  }
  return name || 'missing_header'
}

export function parseSpreadsheetRows(rows: unknown[][], resultTypes: string[]): ResultImportRow[] {
  const [headerRow, ...dataRows] = rows
  if (!headerRow?.length) throw new Error('The spreadsheet has no header row.')
  const headerValues = headerRow.map(cellValue)
  const formattedHeaders = headerValues.map((value) => value.replace(/\s/g, '_').toLowerCase())
  const headers = formattedHeaders.map((value) =>
    normalizeHeader(value, resultTypes, formattedHeaders),
  )
  return dataRows
    .filter((row) => row.some((value) => cellValue(value) !== ''))
    .map((row) =>
      Object.fromEntries(headers.map((header, index) => [header, cellValue(row[index])])),
    )
}

const utf8 = new TextDecoder('utf-8', { fatal: true })

function decodeUtf8(data: ArrayBuffer): string | null {
  try {
    return utf8.decode(data)
  } catch {
    return null
  }
}

/**
 * SheetJS reads CSV bytes as a single-byte encoding, which garbles UTF-8 text such as `ä`.
 * CSV files that are valid UTF-8 are therefore decoded first; other CSV files keep the
 * byte-wise reading, which suits legacy Windows-1252 exports.
 */
async function readWorkbook(file: File): Promise<XLSX.WorkBook> {
  const data = await file.arrayBuffer()
  const text = file.type === 'text/csv' || /\.csv$/i.test(file.name) ? decodeUtf8(data) : null
  return text === null
    ? XLSX.read(data, { type: 'array', raw: false })
    : XLSX.read(text, { type: 'string', raw: false })
}

export async function readSpreadsheetFile(
  file: File,
  resultTypes: string[],
): Promise<ResultImportRow[]> {
  const workbook = await readWorkbook(file)
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]!]
  if (!firstSheet) throw new Error('The spreadsheet has no worksheet.')
  const rows = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, {
    header: 1,
    defval: '',
    raw: false,
  })
  return parseSpreadsheetRows(rows, resultTypes)
}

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
  const workbook = await readWorkbook(file)
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]!]
  if (!firstSheet) throw new Error('The CSV file has no data.')
  const rows = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, {
    header: 1,
    defval: '',
    raw: false,
  })
  return parseSiusRows(rows)
}
