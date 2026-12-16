import axios from 'axios'

export function isPermissionDenied(error: unknown): boolean {
  return axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)
}

function messageStrings(value: unknown): string[] {
  if (typeof value === 'string') return value ? [value] : []
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string')
  return []
}

/**
 * Returns the string messages of a DRF 400 validation response, from both field and
 * `non_field_errors` entries. Any other error yields an empty list.
 */
export function validationMessages(error: unknown): string[] {
  if (!axios.isAxiosError(error) || error.response?.status !== 400) return []
  const data: unknown = error.response.data
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    return Object.values(data).flatMap(messageStrings)
  }
  return messageStrings(data)
}

/** Messages for a failed write: `denied` for 401/403, else validation messages or `fallback`. */
export function saveErrorMessages(error: unknown, denied: string, fallback: string): string[] {
  if (isPermissionDenied(error)) return [denied]
  const messages = validationMessages(error)
  return messages.length ? messages : [fallback]
}
