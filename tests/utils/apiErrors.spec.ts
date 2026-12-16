import { describe, expect, it } from 'vitest'
import { isPermissionDenied, saveErrorMessages, validationMessages } from '@/utils/apiErrors'
import { httpError } from '../support/axios'

describe('apiErrors', () => {
  it('detects authentication and permission failures only', () => {
    expect(isPermissionDenied(httpError(401))).toBe(true)
    expect(isPermissionDenied(httpError(403))).toBe(true)
    expect(isPermissionDenied(httpError(400))).toBe(false)
    expect(isPermissionDenied(new Error('network'))).toBe(false)
  })

  it('collects field, non-field, string and list validation messages', () => {
    expect(
      validationMessages(
        httpError(400, { result: ['Invalid result value'], non_field_errors: ['No season'], x: 1 }),
      ),
    ).toEqual(['Invalid result value', 'No season'])
    expect(validationMessages(httpError(400, ['Invalid season']))).toEqual(['Invalid season'])
    expect(validationMessages(httpError(400, 'Bad request'))).toEqual(['Bad request'])
    expect(validationMessages(httpError(400, ''))).toEqual([])
    expect(validationMessages(httpError(500, { detail: ['Server'] }))).toEqual([])
    expect(validationMessages(new Error('network'))).toEqual([])
  })

  it('chooses denied, validation or fallback save messages', () => {
    expect(saveErrorMessages(httpError(403), 'denied', 'failed')).toEqual(['denied'])
    expect(saveErrorMessages(httpError(400, { date: ['Future'] }), 'denied', 'failed')).toEqual([
      'Future',
    ])
    expect(saveErrorMessages(httpError(500), 'denied', 'failed')).toEqual(['failed'])
  })
})
