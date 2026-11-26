import type { components } from '@/services/kiti/schema'

type CurrentUser = components['schemas']['CurrentUser']

export const authenticatedUser: CurrentUser = {
  is_authenticated: true,
  is_staff: false,
  is_superuser: false,
  first_name: 'Test',
  last_name: 'User',
  email: 'test.user@example.org',
  area_manager: [],
  sport_manager: [],
}

export const unauthenticatedUser: CurrentUser = {
  is_authenticated: false,
  is_staff: false,
  is_superuser: false,
  first_name: '',
  last_name: '',
  email: '',
  area_manager: [],
  sport_manager: [],
}

export const staffUser: CurrentUser = {
  ...authenticatedUser,
  is_staff: true,
}

export const superUser: CurrentUser = {
  ...authenticatedUser,
  is_staff: true,
  is_superuser: true,
}

export const nullUser: CurrentUser | null = null
