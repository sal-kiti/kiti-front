import type { components } from '@/services/kiti/schema'
import { fakeEvent } from './events'

export const fakeCompetition: components['schemas']['Competition'] = {
  id: 1,
  name: 'Test competition',
  description: 'Competition description',
  date_start: '2024-01-01',
  date_end: '2024-01-02',
  location: 'Test Location',
  organization: 1,
  organization_info: fakeEvent.organization_info,
  event: 42,
  event_info: fakeEvent,
  type: 1,
  type_info: {
    id: 1,
    name: '10m competition',
    abbreviation: '10m',
    sport: 1,
    number_of_rounds: 1,
    max_result: '100',
    min_result: '0',
    personal: true,
    team: false,
    permissions: {},
  },
  level: 1,
  level_info: { id: 1, name: 'Open', abbreviation: 'O', permissions: {} },
  permissions: {},
  has_results: false,
}
