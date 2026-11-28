export function createNamedStub(name: string, testId: string) {
  return {
    name,
    template: `<div data-testid="${testId}" />`,
  }
}

export const routerLinkStub = {
  props: ['to'],
  template: '<a data-testid="router-link" :href="to"><slot /></a>',
}

export const routerViewStub = {
  template: '<div data-testid="router-view" />',
}

export const languageSwitcherStub = {
  props: ['customClass'],
  template: '<div data-testid="language-switcher">{{ customClass || "default" }}</div>',
}

export const competitionListStub = {
  props: ['competitions'],
  template: '<div data-testid="competition-list">{{ competitions.length }}</div>',
}

export const eventInformationBasicStub = {
  props: ['event'],
  template: '<div data-testid="event-info-basic">{{ event?.name }}</div>',
}

export const eventInformationManagementStub = {
  emits: ['update:event'],
  props: ['event', 'canUpdate', 'saving'],
  template:
    '<button data-testid="event-info-management" @click="$emit(\'update:event\', event)" />',
}
