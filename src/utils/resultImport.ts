import * as XLSX from 'xlsx'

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

/** The cells of the file's first worksheet, row by row; throws `missingSheetMessage` without one. */
export async function readFirstSheetRows(
  file: File,
  missingSheetMessage: string,
): Promise<unknown[][]> {
  const workbook = await readWorkbook(file)
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]!]
  if (!firstSheet) throw new Error(missingSheetMessage)
  return XLSX.utils.sheet_to_json<unknown[]>(firstSheet, { header: 1, defval: '', raw: false })
}

export async function readSpreadsheetFile(
  file: File,
  resultTypes: string[],
): Promise<ResultImportRow[]> {
  const rows = await readFirstSheetRows(file, 'The spreadsheet has no worksheet.')
  return parseSpreadsheetRows(rows, resultTypes)
}
