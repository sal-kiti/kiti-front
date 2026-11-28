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
