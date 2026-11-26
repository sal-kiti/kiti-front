import type { components } from '@/services/kiti/schema'

type Event = components['schemas']['Event']
type CompetitionInfo = components['schemas']['CompetitionInfo']

export const fakeCompetitions: CompetitionInfo[] = [
  {
    id: 1,
    type: '10m competition',
    sport: 1,
    level: 'beginner',
    date_start: '2024-01-01',
    date_end: '2024-01-02',
  },
  {
    id: 2,
    type: '50m competition',
    sport: 1,
    level: 'advanced',
    date_start: '2024-01-03',
    date_end: '2024-01-03',
  },
]

export const manyCompetitions: CompetitionInfo[] = Array.from({ length: 51 }, (_, index) => ({
  id: index + 1,
  type: `Type ${index + 1}`,
  sport: 1,
  level: 'open',
  date_start: '2024-03-01',
  date_end: '2024-03-01',
}))

export const fakeEvent: Event = {
  id: 42,
  name: 'Test Event',
  date_start: '2024-01-01',
  date_end: '2024-01-03',
  location: 'Test Location',
  organization: 1,
  organization_info: {
    id: 1,
    name: 'Test Organization',
    abbreviation: 'TO',
    permissions: {},
  },
  competitions: fakeCompetitions,
  public: true,
  approved: true,
  has_results: false,
  notes: '',
  description: '',
  web_page: '',
  invitation: '',
  categories: '',
  permissions: {},
}

export const fakeEventUpdated: Event = {
  ...fakeEvent,
  name: 'Updated Event',
}

export const fakeEventList: Event[] = [fakeEvent, { ...fakeEvent, id: 43, name: 'Another Event' }]

export const fakeEventWithDetails: Event = {
  ...fakeEvent,
  description: 'Local championship event.',
  web_page: 'https://example.org/event',
  invitation: 'https://example.org/invitation',
  categories: 'Junior, Senior',
  notes: 'This is a test event.',
}

export const fakeEventForOrganizers: Event = {
  ...fakeEventWithDetails,
  locked: false,
  optional_dates: 'Must be these dates',
  notes: 'Notes for organisers',
  safety_plan: true,
  international: false,
  toc_agreement: true,
}

export const fakeEventSingleDay: Event = {
  ...fakeEvent,
  date_end: '2024-01-01',
}

export const fakeEventWithoutNotes: Event = {
  ...fakeEvent,
  notes: '',
}

export const fakeUnapprovedEvent: Event = {
  ...fakeEvent,
  approved: false,
}

export const fakeUnpublishedEvent: Event = {
  ...fakeEvent,
  public: false,
}

export const fakeUnlockedEvent: Event = {
  ...fakeEvent,
  locked: false,
}
