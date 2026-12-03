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

/** Builds the Django admin destination used by legacy result and history links. */
export function legacyAdminUrl(modelName: string, objectId: string, history = false): string {
  let base = normalizeBase(import.meta.env.VITE_APP_ADMIN_URL || '/admin')
  while (base.endsWith('/')) base = base.slice(0, -1)
  const historyPath = history ? '/history' : ''
  return `${base}/results/${encodeURIComponent(modelName)}/${encodeURIComponent(objectId)}${historyPath}/`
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

/** Default post-login/logout path: the app root under VITE_APP_PUBLIC_PATH. */
export function defaultNextPath(): string {
  const base = import.meta.env.VITE_APP_PUBLIC_PATH || '/'
  return base.endsWith('/') ? base : base + '/'
}
