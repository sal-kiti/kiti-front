import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { parseSpreadsheetRows, readSpreadsheetFile } from '@/utils/resultImport'
import { parseSiusRows, readSiusFile } from '@/utils/siusImport'

describe('result import parsers', () => {
  it('normalizes spreadsheet headers and maps dynamic result types', () => {
    expect(
      parseSpreadsheetRows(
        [
          ['Final Category', 'SPORT ID', 'Score', 'Score-1', 'Note'],
          ['Senior', '123', '90', '10', ''],
          ['', '', '', '', ''],
        ],
        ['SCORE'],
      ),
    ).toEqual([
      {
        elimination_category: 'Senior',
        sport_id: '123',
        score: '90',
        'score-1': '10',
        note: '',
      },
    ])
  })

  it('rejects spreadsheets without headers', () => {
    expect(() => parseSpreadsheetRows([], [])).toThrow('The spreadsheet has no header row.')
  })

  it('parses SIUS results and their partial scores', () => {
    expect(
      parseSiusRows([
        ['Report'],
        ['', 'Rank', 'Bib No', 'Category', 'Name', 'Nation', 'Total', 'Position', 'Series'],
        ['', '', '', '', '', '', '', '', '1', '2'],
        ['', '1', '123', 'Senior', 'Example Ada', 'ABC', '90-2x', 'Standing', '10', '9'],
        ['', '', '', '', '', '', '', 'Kneeling', '8', '7'],
        ['', '2', '456', 'Senior', 'Sample Bob', 'XYZ', '80', 'Standing', '8', '8'],
      ]),
    ).toEqual([
      {
        position: '1',
        sport_id: '123',
        category: 'Senior',
        organization: 'ABC',
        last_name: 'Example',
        first_name: 'Ada',
        result: '90',
        'x-1': '2',
        'stand-1': '10',
        'stand-2': '9',
        'kneel-1': '8',
        'kneel-2': '7',
      },
      {
        position: '2',
        sport_id: '456',
        category: 'Senior',
        organization: 'XYZ',
        last_name: 'Sample',
        first_name: 'Bob',
        result: '80',
        'stand-1': '8',
        'stand-2': '8',
      },
    ])
  })

  it('returns no SIUS rows when it cannot identify the header', () => {
    expect(
      parseSiusRows([
        ['Rank', 'Bib'],
        ['1', '123'],
      ]),
    ).toEqual([])
  })
})

describe('spreadsheet file reading', () => {
  const expected = [{ athlete: 'Äijä', bow: 'Tähtäin' }]

  it('decodes UTF-8 CSV files with and without a byte order mark', async () => {
    const text = 'athlete,bow\nÄijä,Tähtäin\n'
    await expect(readSpreadsheetFile(new File([text], 'divari.csv'), [])).resolves.toEqual(expected)
    await expect(
      readSpreadsheetFile(new File(['\uFEFF' + text], 'upload', { type: 'text/csv' }), []),
    ).resolves.toEqual(expected)
  })

  it('keeps reading single-byte CSV exports that are not valid UTF-8', async () => {
    const latin1 = Uint8Array.from('athlete,bow\nÄijä,Tähtäin\n', (char) => char.charCodeAt(0))
    await expect(readSpreadsheetFile(new File([latin1], 'legacy.csv'), [])).resolves.toEqual(
      expected,
    )
  })

  it('reads non-ASCII text from XLSX workbooks', async () => {
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.aoa_to_sheet([
        ['athlete', 'bow'],
        ['Äijä', 'Tähtäin'],
      ]),
      'Sheet1',
    )
    const data = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
    await expect(readSpreadsheetFile(new File([data], 'divari.xlsx'), [])).resolves.toEqual(
      expected,
    )
  })

  it('decodes UTF-8 SIUS CSV files', async () => {
    const text = [
      'Report',
      ',Rank,Bib No,Category,Name,Nation,Total,Position,Series',
      ',,,,,,,,1,2',
      ',1,123,Senior,Äijä Ampuja,ABC,90,Standing,10,9',
    ].join('\n')
    const [row] = await readSiusFile(new File([text], 'sius.csv'))
    expect(row).toMatchObject({ position: '1', sport_id: '123' })
    expect(Object.values(row!).join(' ')).toContain('Äijä')
  })
})
