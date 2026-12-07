import { describe, expect, it } from 'vitest'
import { createProfileMessages } from '@/organization/messages'
import { salProfile, type OrganizationProfile } from '@/organization/profile'
import baseMessages from '@/i18n'

function profileWithOverrides(
  translationOverrides: OrganizationProfile['translationOverrides'],
): OrganizationProfile {
  return {
    ...salProfile,
    translationOverrides,
  }
}

describe('profile translation overrides', () => {
  it('keeps SAL messages unchanged by default', () => {
    expect(createProfileMessages(salProfile)).toEqual(baseMessages)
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
})
