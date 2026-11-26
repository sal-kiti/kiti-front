import { authenticatedUser, unauthenticatedUser } from './users'
import { fakeCompetitions, fakeEvent } from './events'

import type { components } from '@/services/kiti/schema'

type Event = components['schemas']['Event']
type CompetitionInfo = components['schemas']['CompetitionInfo']
type CurrentUser = components['schemas']['CurrentUser']

export function buildCompetition(
  overrides: Partial<CompetitionInfo> = {},
): CompetitionInfo {
  return {
    ...fakeCompetitions[0]!,
    ...overrides,
  }
}

export function buildEvent(overrides: Partial<Event> = {}): Event {
  return {
    ...fakeEvent,
    ...overrides,
    organization_info: {
      ...fakeEvent.organization_info,
      ...overrides.organization_info,
    },
    competitions: overrides.competitions ?? fakeEvent.competitions,
  }
}

export function buildUser(overrides: Partial<CurrentUser> = {}): CurrentUser {
  return {
    ...authenticatedUser,
    ...overrides,
  }
}

export function buildGuestUser(overrides: Partial<CurrentUser> = {}): CurrentUser {
  return {
    ...unauthenticatedUser,
    ...overrides,
  }
}
