export function normalizeBase(raw: string | undefined): string {
  if (!raw) return location.origin
  const isAbsolute = /^https?:\/\//i.test(raw)
  if (isAbsolute) {
    return raw
  }
  // treat as path only
  if (!raw.startsWith('/')) raw = '/' + raw
  return location.origin + raw
}
