import { describe, expect, it } from 'vitest'
import { createProfileMessages, mergeMessageOverrides } from '@/organization/messages'
import type { OrganizationProfile } from '@/organization/profile'
import salProfile from '@/organization/profiles/sal'
import sjalProfile from '@/organization/profiles/sjal'
import { buildFeature, buildProfile } from '../fixtures/features'
import baseMessages from '@/i18n'

function profileWithOverrides(
  translationOverrides: OrganizationProfile['translationOverrides'],
): OrganizationProfile {
  return buildProfile({ translationOverrides })
}

describe('profile translation overrides', () => {
  it('keeps the shared messages unchanged without features or overrides', () => {
    expect(createProfileMessages(buildProfile({ features: [] }))).toEqual(baseMessages)
  })

  it('deeply overrides selected strings while preserving other messages', () => {
    const profile = profileWithOverrides({
      en: { app_title: 'Fixture', home: { heading: 'Welcome to the fixture' } },
      fi: { home: { heading: 'Tervetuloa esimerkkiin' } },
    })

    const customized = createProfileMessages(profile)

    expect(customized.en.app_title).toBe('Fixture')
    expect(customized.en.home.heading).toBe('Welcome to the fixture')
    expect(customized.en.home.description).toBe(baseMessages.en.home.description)
    expect(customized.fi.app_title).toBe(baseMessages.fi.app_title)
    expect(customized.fi.home.heading).toBe('Tervetuloa esimerkkiin')
  })

  it('does not mutate shared base messages between profiles', () => {
    const customized = createProfileMessages(
      profileWithOverrides({ en: { home: { heading: 'Customized' } } }),
    )
    const unchanged = createProfileMessages(salProfile)

    expect(customized.en.home.heading).toBe('Customized')
    expect(unchanged.en.home.heading).toBe(baseMessages.en.home.heading)
    expect(baseMessages.en.home.heading).not.toBe('Customized')
  })

  it('adds the translations of enabled features only', () => {
    const sal = createProfileMessages(salProfile) as Record<string, Record<string, unknown>>
    const sjal = createProfileMessages(sjalProfile) as Record<string, Record<string, unknown>>

    expect(sal.en).toHaveProperty('pelias.title')
    expect(sal.fi).toHaveProperty('sius.invalid_file')
    expect(sjal.en).not.toHaveProperty('pelias')
    expect(sjal.en).not.toHaveProperty('sius')
    expect(sal.en).not.toHaveProperty('divari')
    expect(sal.fi).not.toHaveProperty('sjal')
    expect(sjal.en).toHaveProperty('divari.title', 'Divari')
    expect(sjal.fi).toHaveProperty('sjal.ranking')
    expect(sjal.fi).toHaveProperty('app_title', 'Tilasto')
  })

  it('lets a profile reword the translations of its features', () => {
    const sjal = createProfileMessages(sjalProfile) as Record<string, Record<string, unknown>>
    expect(sjal.fi).toHaveProperty('statistics_divisions.division', 'Jousityyppi')
    expect(sjal.en).toHaveProperty('statistics_divisions.division', 'Division')
  })

  it('names saved statistics qualifications for SJAL', () => {
    const sjal = createProfileMessages(sjalProfile) as Record<string, Record<string, unknown>>
    const sal = createProfileMessages(salProfile) as Record<string, Record<string, unknown>>
    expect(sjal.en).toHaveProperty('stats.saved_links', 'Qualifications')
    expect(sjal.fi).toHaveProperty('stats.saved_links', 'Karsinnat')
    expect(sal.en).toHaveProperty('stats.saved_links', 'Saved statistics')
    expect(sjal.fi).toHaveProperty('stats.link_name', 'Nimi')
  })

  it('rejects a feature translation namespace that replaces a shared one', () => {
    const feature = buildFeature({ messages: { en: { home: {} }, fi: {} } })

    expect(() => createProfileMessages(buildProfile({ features: [feature] }))).toThrow(
      'Feature "fixture" redefines the translation "home".',
    )
  })

  it('rejects an override that changes the type of a message', () => {
    const profile = profileWithOverrides({ en: { home: 'not a section' } as never })

    expect(() => createProfileMessages(profile)).toThrow('Invalid translation override at "home".')
  })

  it('overrides messages precompiled at build time', () => {
    const compiled = (text: string) => ({ t: 0, b: { t: 2, i: [{ t: 3 }], s: text } })
    const base = { app_title: compiled('Kiti'), home: { heading: compiled('Home') } }

    expect(
      mergeMessageOverrides(base, { app_title: compiled('Fixture'), home: { heading: 'Text' } }),
    ).toEqual({ app_title: compiled('Fixture'), home: { heading: 'Text' } })
    expect(() => mergeMessageOverrides(base, { home: compiled('Home') })).toThrow(
      'Invalid translation override at "home".',
    )
    expect(() => mergeMessageOverrides(base, { app_title: { nested: 'x' } })).toThrow(
      'Invalid translation override at "app_title".',
    )
  })
})
