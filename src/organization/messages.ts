import type { FeatureContribution } from '@/features/registry'
import type { MessageLanguages, MessageSchema, OrganizationProfile } from '@/organization/profile'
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

function addFeatureMessages(
  base: Record<string, unknown>,
  feature: FeatureContribution,
  language: MessageLanguages,
) {
  const messages = feature.messages?.[language] ?? {}
  const duplicate = Object.keys(messages).find((key) => Object.hasOwn(base, key))
  if (duplicate) {
    throw new TypeError(`Feature "${feature.id}" redefines the translation "${duplicate}".`)
  }
  return { ...base, ...messages }
}

function createLanguageMessages(profile: OrganizationProfile, language: MessageLanguages) {
  const withFeatures = profile.features.reduce(
    (messages, feature) => addFeatureMessages(messages, feature, language),
    baseMessages[language] as Record<string, unknown>,
  )
  return mergeNode(withFeatures, profile.translationOverrides[language] ?? {})
}

/**
 * Shared messages plus the translations of the profile's enabled features, with the profile's
 * overrides applied. Disabled features' translations are not part of the build.
 */
export function createProfileMessages(profile: OrganizationProfile): typeof baseMessages {
  return {
    en: createLanguageMessages(profile, 'en') as MessageSchema,
    fi: createLanguageMessages(profile, 'fi') as (typeof baseMessages)['fi'],
  }
}
