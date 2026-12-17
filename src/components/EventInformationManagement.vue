<template>
  <div class="row">
    <div v-if="props.event.notes !== undefined" class="col-12 q-mb-md">
      <div class="info-title">{{ $t('notes') }}</div>
      <div class="info-content">{{ props.event.notes || $t('no_notes') }}</div>
    </div>
  </div>
  <div class="row">
    <div v-if="props.event.safety_plan !== undefined" class="col-xs-6 col-md-3 q-mb-md">
      <div class="info-title">{{ $t('safety_plan') }}</div>
      <q-icon v-if="props.event.safety_plan" :name="matCheck" color="positive" size="2rem" />
      <q-icon v-else :name="matWarningAmber" color="negative" size="2rem" />
      <span>{{ $t(props.event.safety_plan ? 'yes' : 'no') }}</span>
    </div>
    <div v-if="props.event.approved !== undefined" class="col-xs-6 col-md-3 q-mb-md">
      <div class="info-title">{{ $t('approved') }}</div>
      <q-toggle
        v-if="app.editMode && props.canUpdate"
        v-model="approveModel"
        :disable="props.saving"
        :checked-icon="matCheck"
        color="green"
        :unchecked-icon="matClear"
        :aria-label="$t('approved')"
      />
      <q-checkbox
        v-if="app.editMode && props.canUpdate"
        v-model="approveIncludeCompetitions"
        :disable="props.saving"
        :label="$t('include_competitions')"
        :aria-label="`${$t('approved')}: ${$t('include_competitions')}`"
      />
      <span v-else>{{ $t(props.event.approved ? 'yes' : 'no') }}</span>
    </div>
    <div v-if="props.event.public !== undefined" class="col-xs-6 col-md-3 q-mb-md">
      <div class="info-title">{{ $t('published') }}</div>
      <q-toggle
        v-if="app.editMode && props.canUpdate"
        v-model="publishModel"
        :disable="props.saving"
        :checked-icon="matVisibility"
        color="green"
        :unchecked-icon="matClear"
        :aria-label="$t('published')"
      />
      <q-checkbox
        v-if="app.editMode && props.canUpdate"
        v-model="publishIncludeCompetitions"
        :disable="props.saving"
        :label="$t('include_competitions')"
        :aria-label="`${$t('published')}: ${$t('include_competitions')}`"
      />
      <span v-else>{{ $t(props.event.public ? 'yes' : 'no') }}</span>
    </div>
    <div v-if="props.event.locked !== undefined" class="col-xs-6 col-md-3 q-mb-md">
      <div class="info-title">{{ $t('locked') }}</div>
      <q-toggle
        v-if="app.editMode && props.canUpdate"
        v-model="lockModel"
        :disable="props.saving"
        :checked-icon="matLock"
        color="black"
        :unchecked-icon="matLockOpen"
        :aria-label="$t('locked')"
      />
      <q-checkbox
        v-if="app.editMode && props.canUpdate"
        v-model="lockIncludeCompetitions"
        :disable="props.saving"
        :label="$t('include_competitions')"
        :aria-label="`${$t('locked')}: ${$t('include_competitions')}`"
      />
      <span v-else>{{ $t(props.event.locked ? 'yes' : 'no') }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  matCheck,
  matClear,
  matLock,
  matLockOpen,
  matVisibility,
  matWarningAmber,
} from '@quasar/extras/material-icons'
import { computed, ref } from 'vue'
import type { components } from '@/services/kiti/schema'
import type { EventPatch } from '@/services/kiti/events'
import { useAppStore } from '@/stores/app'
const app = useAppStore()
type Event = components['schemas']['Event']
const approveIncludeCompetitions = ref(false)
const publishIncludeCompetitions = ref(false)
const lockIncludeCompetitions = ref(false)

const props = defineProps<{
  event: Event
  canUpdate: boolean
  saving: boolean
}>()
const emit = defineEmits<{ 'update:event': [value: EventPatch] }>()
const approveModel = computed<boolean>({
  get: () => !!props.event.approved,
  set: (val) =>
    emit('update:event', {
      id: props.event.id,
      approved: val,
      include_competitions: approveIncludeCompetitions.value,
    }),
})

const publishModel = computed<boolean>({
  get: () => !!props.event.public,
  set: (val) =>
    emit('update:event', {
      id: props.event.id,
      public: val,
      include_competitions: publishIncludeCompetitions.value,
    }),
})
const lockModel = computed<boolean>({
  get: () => !!props.event.locked,
  set: (val) =>
    emit('update:event', {
      id: props.event.id,
      locked: val,
      include_competitions: lockIncludeCompetitions.value,
    }),
})
</script>
