import { describe, expect, it } from 'vitest'
import { parseSiusRows, parseSpreadsheetRows } from '@/utils/resultImport'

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
