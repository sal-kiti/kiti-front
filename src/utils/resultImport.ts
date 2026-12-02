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

export async function readSpreadsheetFile(
  file: File,
  resultTypes: string[],
): Promise<ResultImportRow[]> {
  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', raw: false })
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

export function parseSiusRows(rows: unknown[][]): ResultImportRow[] {
  const headerRow = rows.findIndex(
    (row) => row.length > 1 && siusHeaders.rank!.includes(cellValue(row[1])),
  )
  if (headerRow < 0) return []

  const columns = rows[headerRow]!
  const indexes = Object.fromEntries(
    Object.entries(siusHeaders).flatMap(([key, choices]) => {
      const index = findHeaderIndex(columns, choices)
      return index === undefined ? [] : [[key, index]]
    }),
  ) as Partial<Record<keyof typeof siusHeaders, number>>
  const rankIndex = indexes.rank
  if (rankIndex === undefined) return []

  const partialColumns = new Map<string, number>()
  const secondHeader = rows[headerRow + 1]
  if (indexes.series !== undefined && secondHeader && !cellValue(secondHeader[rankIndex])) {
    for (let index = indexes.series; index < secondHeader.length; index++) {
      const name = cellValue(secondHeader[index])
      if (name) partialColumns.set(name, index)
    }
  }

  const parsed: ResultImportRow[] = []
  for (let rowIndex = headerRow + 1; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex]!
    const position = Number.parseInt(cellValue(row[rankIndex]), 10)
    if (!Number.isInteger(position) || position < 1) continue

    let resultLines = 1
    for (let offset = 1; offset < rows.length - rowIndex; offset++) {
      const next = rows[rowIndex + offset]!
      if (
        cellValue(next[rankIndex]) ||
        (indexes.sport_id !== undefined && cellValue(next[indexes.sport_id])) ||
        (indexes.name !== undefined && cellValue(next[indexes.name]))
      ) {
        resultLines = offset
        break
      }
    }

    const result: ResultImportRow = { position: String(position) }
    const put = (key: string, index: number | undefined) => {
      if (index !== undefined && cellValue(row[index])) result[key] = cellValue(row[index])
    }
    put('sport_id', indexes.sport_id)
    put('category', indexes.category)
    put('organization', indexes.organization)
    put('info', indexes.remarks)
    if (indexes.name !== undefined) {
      const [lastName, ...firstName] = cellValue(row[indexes.name]).split(/\s+/)
      if (lastName) result.last_name = lastName
      if (firstName.length) result.first_name = firstName.join(' ')
    }

    for (let offset = 0; offset < resultLines; offset++) {
      const resultLine = rows[rowIndex + offset]!
      if (indexes.total !== undefined && cellValue(resultLine[indexes.total])) {
        const total = cellValue(resultLine[indexes.total])
        const [score, xCount] = total.split('-')
        result.result = score!.trim()
        if (xCount) result['x-1'] = xCount.split('x')[0]!.trim()
      }
      if (indexes.subtotal !== undefined && cellValue(resultLine[indexes.subtotal])) {
        result[`psum-${offset + 1}`] = cellValue(resultLine[indexes.subtotal])
      }
      if (indexes.position !== undefined) {
        const stance = cellValue(resultLine[indexes.position]).toLowerCase()
        const positionName =
          stance === 'kneeling' || stance === 'polvi'
            ? 'kneel'
            : stance === 'prone' || stance === 'makuu'
              ? 'prone'
              : stance === 'standing' || stance === 'pysty'
                ? 'stand'
                : null
        if (positionName) {
          for (const [name, column] of partialColumns) {
            const value = cellValue(resultLine[column])
            if (value) result[`${positionName}-${name}`] = value
          }
          if (indexes.subtotal !== undefined && cellValue(resultLine[indexes.subtotal])) {
            result[`${positionName[0]}sum-1`] = cellValue(resultLine[indexes.subtotal])
          }
        }
      } else {
        for (const [name, column] of partialColumns) {
          const value = cellValue(resultLine[column])
          if (value) {
            const order = Number(name) + offset * partialColumns.size
            result[`part-${Number.isFinite(order) ? order : name}`] = value
          }
        }
      }
    }
    parsed.push(result)
  }
  return parsed
}

export async function readSiusFile(file: File): Promise<ResultImportRow[]> {
  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', raw: false })
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]!]
  if (!firstSheet) throw new Error('The CSV file has no data.')
  const rows = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, {
    header: 1,
    defval: '',
    raw: false,
  })
  return parseSiusRows(rows)
}
