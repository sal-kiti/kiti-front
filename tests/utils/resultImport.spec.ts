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

  it('parses the legacy SIUS test export like the legacy parser', () => {
    // The legacy ParseSiusData test data as sparse rows of 25 columns.
    const cells: Record<number, string>[] = [
      { 6: 'Test competition' },
      {
        1: 'Rank',
        2: 'FP',
        4: 'Bib No',
        5: 'Name',
        9: 'Nation',
        11: 'Position',
        12: 'Series',
        15: 'Sub Total',
        16: 'Total',
        19: 'Remarks',
      },
      { 12: '1', 13: '2' },
      {
        1: '1',
        2: '90',
        4: '3456789',
        5: 'ARCHER Master',
        9: 'LC',
        11: 'Kneeling',
        12: '100',
        13: '99',
        15: '199',
        19: 'Test remark',
      },
      { 11: 'Prone', 12: '100', 13: '100', 15: '200' },
      { 11: 'Standing', 12: '99', 13: '98', 15: '197', 16: '596-49x' },
      {
        1: '2',
        2: '89',
        4: '1234567',
        5: 'ATHLETE Apprentice',
        9: 'Village',
        11: 'Kneeling',
        12: '100',
        13: '97',
        15: '197',
      },
      { 11: 'Prone', 12: '99', 13: '97', 15: '196' },
      { 11: 'Standing', 12: '99', 13: '98', 15: '197', 16: '590-43x' },
      { 1: 'Summary' },
    ]
    const rows = cells.map((row) => Array.from({ length: 25 }, (_, index) => row[index] ?? ''))
    const series = (kneel: string[], prone: string[], stand: string[]) => ({
      'kneel-1': kneel[0],
      'kneel-2': kneel[1],
      'ksum-1': kneel[2],
      'prone-1': prone[0],
      'prone-2': prone[1],
      'stand-1': stand[0],
      'stand-2': stand[1],
      'ssum-1': stand[2],
    })

    // The legacy parser returned positions as numbers; the API accepts either.
    expect(parseSiusRows(rows)).toEqual([
      {
        position: '1',
        sport_id: '3456789',
        organization: 'LC',
        info: 'Test remark',
        last_name: 'ARCHER',
        first_name: 'Master',
        result: '596',
        'x-1': '49',
        'psum-1': '200',
        'psum-2': '200',
        'psum-3': '197',
        ...series(['100', '99', '199'], ['100', '100'], ['99', '98', '197']),
      },
      {
        position: '2',
        sport_id: '1234567',
        organization: 'Village',
        last_name: 'ATHLETE',
        first_name: 'Apprentice',
        result: '590',
        'x-1': '43',
        'psum-1': '196',
        'psum-2': '196',
        'psum-3': '197',
        ...series(['100', '97', '197'], ['99', '97'], ['99', '98', '197']),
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
