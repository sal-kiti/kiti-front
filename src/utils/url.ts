/** Resolve a configured HTTP(S) URL or local path; an empty value uses the current origin. */
export function normalizeBase(raw: string | undefined): string {
  if (!raw) return location.origin
  const isAbsolute = /^https?:\/\//i.test(raw)
  if (isAbsolute) {
    return raw
  }

  if (!raw.startsWith('/')) raw = '/' + raw
  return location.origin + raw
}

/** Allows only absolute HTTP(S) links from API data. */
export function isHttpUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) return false
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}
