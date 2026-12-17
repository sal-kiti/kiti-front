import { readFirstSheetRows } from '@/utils/spreadsheet'

export type ResultImportRow = Record<string, string>

export function cellValue(value: unknown): string {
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
  const rows = await readFirstSheetRows(file, 'The spreadsheet has no worksheet.')
  return parseSpreadsheetRows(rows, resultTypes)
}
