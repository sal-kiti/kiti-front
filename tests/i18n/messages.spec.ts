import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { pohjolanMaljaFeature } from '@/features/pohjolanMalja'
import { divariFeature } from '@/features/divari'
import { sjalRankingFeature } from '@/features/sjalRanking'
import { peliasFeature } from '@/features/pelias'
import { siusImportFeature } from '@/features/siusImport'
import { statisticsDivisionsFeature } from '@/features/statisticsDivisions'
import { statisticsGenderFeature } from '@/features/statisticsGender'
import { createProfileMessages } from '@/organization/messages'
import { buildProfile } from '../fixtures/features'

// Every feature enabled, so that feature pages are checked against their own translations.
const locales = createProfileMessages(
  buildProfile({
    features: [
      pohjolanMaljaFeature,
      divariFeature,
      sjalRankingFeature,
      peliasFeature,
      siusImportFeature,
      statisticsDivisionsFeature,
      statisticsGenderFeature,
    ],
  }),
)

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'i18n' ? [] : sourceFiles(path)
    return /\.(vue|ts)$/.test(entry.name) ? [path] : []
  })
}

function hasMessage(messages: unknown, key: string): boolean {
  let node = messages
  for (const part of key.split('.')) {
    if (!node || typeof node !== 'object') return false
    node = (node as Record<string, unknown>)[part]
  }
  return typeof node === 'string'
}

/** Literal keys passed to t, $t, tc or $tc; keys built at runtime are not checked. */
function literalKeys(file: string): string[] {
  const pattern = /(?:\$t|\bt|\$tc|\btc)\(\s*'([\w]+(?:\.[\w]+)*)'/g
  return [...readFileSync(file, 'utf8').matchAll(pattern)].map((match) => match[1]!)
}

describe('translation messages', () => {
  it('define every literal key used in the source in both languages', () => {
    const missing = sourceFiles('src').flatMap((file) =>
      literalKeys(file).flatMap((key) =>
        Object.entries(locales)
          .filter(([, messages]) => !hasMessage(messages, key))
          .map(([locale]) => `${locale}: ${key} (${file})`),
      ),
    )
    expect([...new Set(missing)]).toEqual([])
  })

  it('define the bow type and import state names built at runtime', () => {
    const keys = [
      ...[
        'recurve',
        'compound',
        'barebow',
        'longbow',
        'junrecurve',
        'juncompound',
        'junbarebow',
      ].map((type) => `divari.bow_types.${type}`),
      ...['imported', 'updated', 'failed'].map((state) => `divari.import_state.${state}`),
    ]
    for (const [locale, messages] of Object.entries(locales)) {
      expect(
        keys.filter((key) => !hasMessage(messages, key)),
        locale,
      ).toEqual([])
    }
  })
})
