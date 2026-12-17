import { describe, expect, it, vi } from 'vitest'
import * as XLSX from 'xlsx'
import { downloadSpreadsheet } from '@/utils/spreadsheet'

const { writeFile } = vi.hoisted(() => ({ writeFile: vi.fn() }))
vi.mock('xlsx', async (importOriginal) => ({ ...(await importOriginal()), writeFile }))

describe('spreadsheet download', () => {
  it('writes the rows to a named sheet of a downloaded workbook', async () => {
    await downloadSpreadsheet([{ status: 'ok', sport_id: '12' }], 'debug', 'debug.xlsx')

    const [workbook, filename] = writeFile.mock.calls[0] as [XLSX.WorkBook, string]
    expect(filename).toBe('debug.xlsx')
    expect(workbook.SheetNames).toEqual(['debug'])
    expect(XLSX.utils.sheet_to_json(workbook.Sheets.debug!)).toEqual([
      { status: 'ok', sport_id: '12' },
    ])
  })
})
