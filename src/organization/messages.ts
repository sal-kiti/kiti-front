import type { OrganizationProfile, MessageSchema } from '@/organization/profile'
import baseMessages from '@/i18n'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function mergeNode(base: Record<string, unknown>, overrides: Record<string, unknown>) {
  const merged = { ...base }

  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) continue

    const original = base[key]
    if (isRecord(original) && isRecord(value)) {
      merged[key] = mergeNode(original, value)
    } else if (typeof original === 'string' && typeof value === 'string') {
      merged[key] = value
    } else {
      throw new TypeError(`Invalid translation override at "${key}".`)
    }
  }

  return merged
}

export function createProfileMessages(profile: OrganizationProfile): typeof baseMessages {
  const overrides = profile.translationOverrides
  return {
    en: mergeNode(baseMessages.en, overrides.en ?? {}) as MessageSchema,
    fi: mergeNode(baseMessages.fi, overrides.fi ?? {}) as (typeof baseMessages)['fi'],
  }
}
