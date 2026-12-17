import type { WorkBook } from 'xlsx'

/** Loads the spreadsheet library on first use, so that pages render without waiting for it. */
const loadXlsx = () => import('xlsx')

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
async function readWorkbook(file: File): Promise<WorkBook> {
  const XLSX = await loadXlsx()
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
  const [XLSX, workbook] = await Promise.all([loadXlsx(), readWorkbook(file)])
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]!]
  if (!firstSheet) throw new Error(missingSheetMessage)
  return XLSX.utils.sheet_to_json<unknown[]>(firstSheet, { header: 1, defval: '', raw: false })
}

/** Downloads the rows as a single-sheet Excel workbook. */
export async function downloadSpreadsheet(
  rows: readonly Record<string, unknown>[],
  sheetName: string,
  filename: string,
): Promise<void> {
  const XLSX = await loadXlsx()
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet([...rows]), sheetName)
  XLSX.writeFile(workbook, filename)
}
