import type { paths, components } from './schema'
import { api } from '@/boot/axios'

type Event = components['schemas']['Event']
type EventList = components['schemas']['PaginatedEventList']
type EventRetrieve = paths['/api/events/']['get']
type EventContactQuery = NonNullable<paths['/api/eventcontacts/']['get']['parameters']['query']>
type EventContactList = components['schemas']['PaginatedEventContactList']
type EventContact = components['schemas']['EventContact']
export type EventContactCreate = Omit<EventContact, 'id' | 'event_info' | 'athlete_info'>
type EventCreate = Omit<
  paths['/api/events/']['post']['requestBody']['content']['application/json'],
  'id' | 'organization_info' | 'competitions' | 'permissions' | 'has_results'
>
type EventUpdate = paths['/api/events/{id}/']['put']['requestBody']['content']['application/json']
type EventPatchBody = NonNullable<
  paths['/api/events/{id}/']['patch']['requestBody']
>['content']['application/json']

export type EventPatch = EventPatchBody & {
  id: Event['id']
}

/** Returns the paginated response body; the other event methods return Axios responses. */
async function getEvents(query: EventRetrieve['parameters']['query'] = {}) {
  const result = await api.get<EventList>('events/', { params: query })
  return result.data
}

async function getEvent(id: number) {
  return await api.get<Event>(`events/${id}/`)
}

async function getEventContacts(query: EventContactQuery) {
  const result = await api.get<EventContactList>('eventcontacts/', { params: query })
  return result.data
}

async function createEventContact(contact: EventContactCreate) {
  const { data } = await api.post<EventContact>('eventcontacts/', contact)
  return data
}

async function deleteEventContact(id: number) {
  await api.delete(`eventcontacts/${id}/`)
}

async function createEvent(event: EventCreate) {
  return await api.post<Event>('events/', event)
}

async function updateEvent(id: number, event: EventUpdate) {
  return await api.put<Event>(`events/${id}/`, event)
}

async function patchEvent(id: number, event: EventPatch) {
  return await api.patch<Event>(`events/${id}/`, event)
}

async function deleteEvent(id: number) {
  return await api.delete<Event>(`events/${id}/`)
}

export default {
  createEvent,
  createEventContact,
  deleteEvent,
  deleteEventContact,
  getEvent,
  getEventContacts,
  getEvents,
  patchEvent,
  updateEvent,
}
