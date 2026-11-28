import { ref } from 'vue'

export const mockLocale = ref<'en' | 'fi'>('en')

export function mockT(key: string, count?: number) {
  if (mockLocale.value === 'fi') {
    const finnishTranslations: Record<string, string> = {
      date: 'Päivämäärä',
      name: 'Nimi',
      organizer: 'Järjestäjä',
      location: 'Sijainti',
      'competition.type': 'Laji',
      'competition.level': 'Luokitus',
    }
    if (finnishTranslations[key]) return finnishTranslations[key]
  }

  const translations: Record<string, string> = {
    app_title: 'Kiti',
    menu: 'Menu',
    main_navigation: 'Main navigation',
    login: 'Login',
    logout: 'Logout',
    statistics: 'Statistics',
    info: 'Info',
    back: 'back',
    error_404: 'error_404',
    date: 'date',
    name: 'name',
    organizer: 'organizer',
    location: 'location',
    search: 'search',
    description: 'description',
    web_page: 'web_page',
    invitation: 'invitation',
    categories: 'categories',
    notes: 'notes',
    no_notes: 'no_notes',
    safety_plan: 'safety_plan',
    approved: 'approved',
    published: 'published',
    locked: 'locked',
    include_competitions: 'include_competitions',
    error_loading: 'error_loading',
    error_update_no_permission: 'error_update_no_permission',
  }

  if (key === 'event.title') return count === 2 ? 'Events' : 'Event'
  if (key === 'competition.title') return count === 2 ? 'Competitions' : 'Competition'
  if (key === 'competition.type') return 'competition.type'
  if (key === 'competition.level') return 'competition.level'
  if (key === 'record') return count === 2 ? 'Records' : 'Record'
  if (key === 'athlete') return count === 2 ? 'Athletes' : 'Athlete'

  return translations[key] ?? key
}

export const i18nGlobalMocks = {
  $t: mockT,
}
