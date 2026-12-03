<template>
  <q-page padding :aria-busy="loading || saving || deleting">
    <q-breadcrumbs class="q-mb-md">
      <q-breadcrumbs-el :label="$t('event.title', 2)" to="/events" />
      <q-breadcrumbs-el
        v-if="competition"
        :label="competition.name"
        :to="{ name: 'competition-details', params: { id: competition.id } }"
      />
      <q-breadcrumbs-el :label="$t('result_edit.title')" />
    </q-breadcrumbs>

    <p v-if="loading" aria-live="polite" aria-atomic="true">{{ $t('result_edit.loading') }}</p>
    <q-banner v-else-if="loadError" class="text-negative q-mb-md" role="alert">
      {{ $t('result_edit.load_error') }}
      <template #action>
        <q-btn flat :label="$t('retry')" @click="load" />
      </template>
    </q-banner>
    <template v-else-if="result && form">
      <h1>{{ $t('result_edit.title') }}</h1>
      <h2>{{ competition?.name }}</h2>
      <q-banner v-if="!canEdit" class="text-negative q-mb-md" role="alert">
        {{ $t('result_edit.permission_denied') }}
      </q-banner>
      <template v-else>
        <q-banner v-if="saveError" class="text-negative q-mb-md" role="alert">
          {{ saveError }}
        </q-banner>
        <p v-if="saving || deleting" aria-live="polite" aria-atomic="true">
          {{ $t(deleting ? 'result_edit.deleting' : 'result_edit.saving') }}
        </p>
        <q-form class="result-form" @submit.prevent="save">
          <fieldset>
            <legend>{{ $t('result_edit.athlete') }}</legend>
            <p>{{ athleteName }}</p>
          </fieldset>

          <fieldset>
            <legend>{{ $t('result_edit.title') }}</legend>
            <q-input
              v-model="form.result"
              type="text"
              inputmode="decimal"
              :label="$t('result_edit.result')"
              :disable="saving || deleting"
            />
            <q-input
              v-model.number="form.decimals"
              type="number"
              min="0"
              step="1"
              :label="$t('result_edit.decimals')"
              :disable="saving || deleting"
            />
            <q-input
              v-model="form.result_code"
              :label="$t('result_edit.result_code')"
              maxlength="3"
              :disable="saving || deleting"
            />
            <q-input
              v-model.number="form.position"
              type="number"
              step="1"
              :label="$t('result_edit.position')"
              :disable="saving || deleting"
            />
            <q-input
              v-model.number="form.position_pre"
              type="number"
              step="1"
              :label="$t('result_edit.position_pre')"
              :disable="saving || deleting"
            />
            <q-input
              v-model="form.info"
              type="textarea"
              maxlength="100"
              :label="$t('result_edit.info')"
              :disable="saving || deleting"
            />
          </fieldset>

          <fieldset>
            <legend>{{ $t('result_edit.partial_results') }}</legend>
            <fieldset v-for="(partial, index) in form.partial" :key="index">
              <legend>{{ $t('result_edit.partial_results') }} {{ index + 1 }}</legend>
              <div class="partial-fields">
                <q-select
                  v-model="partial.type"
                  :options="resultTypes"
                  option-label="name"
                  option-value="id"
                  emit-value
                  map-options
                  :label="$t('result_edit.partial_type')"
                  :disable="saving || deleting"
                />
                <q-input
                  v-model.number="partial.order"
                  type="number"
                  min="1"
                  step="1"
                  :label="$t('result_edit.partial_order')"
                  :disable="saving || deleting"
                />
                <q-input
                  v-if="showsPartialValue(partial)"
                  v-model="partial.value"
                  type="text"
                  inputmode="decimal"
                  :label="$t('result_edit.partial_value')"
                  :disable="saving || deleting"
                />
                <q-input
                  v-if="showsPartialValue(partial)"
                  v-model.number="partial.decimals"
                  type="number"
                  min="0"
                  step="1"
                  :label="$t('result_edit.partial_decimals')"
                  :disable="saving || deleting"
                />
                <q-input
                  v-model="partial.code"
                  :label="$t('result_edit.partial_code')"
                  :disable="saving || deleting"
                />
                <q-input
                  v-if="showsPartialTime(partial)"
                  v-model="partial.time"
                  :label="$t('result_edit.partial_time')"
                  :disable="saving || deleting"
                />
                <q-input
                  v-if="showsPartialText(partial)"
                  v-model="partial.text"
                  :label="$t('result_edit.partial_text')"
                  :disable="saving || deleting"
                />
                <q-btn
                  flat
                  color="negative"
                  :label="$t('result_edit.remove_partial')"
                  :aria-label="`${$t('result_edit.remove_partial')} ${index + 1}`"
                  :disable="saving || deleting"
                  @click="removePartial(index)"
                />
              </div>
            </fieldset>
            <q-btn
              outline
              :label="$t('result_edit.add_partial')"
              :disable="saving || deleting"
              @click="addPartial"
            />
          </fieldset>

          <div class="row q-gutter-sm">
            <q-btn
              type="submit"
              color="primary"
              :label="$t('result_edit.save')"
              :loading="saving"
              :disable="deleting"
            />
            <q-btn
              outline
              color="negative"
              :label="$t('result_edit.delete')"
              :disable="saving || deleting"
              @click="deleteDialog = true"
            />
            <q-btn
              flat
              :label="$t('result_edit.cancel')"
              :to="{ name: 'competition-details', params: { id: result.competition } }"
              :disable="saving || deleting"
            />
          </div>
        </q-form>
      </template>
    </template>

    <q-dialog v-model="deleteDialog">
      <q-card role="alertdialog" aria-labelledby="delete-result-title">
        <q-card-section>
          <h2 id="delete-result-title" class="text-h6">
            {{ $t('result_edit.delete_confirm_title') }}
          </h2>
          <p>{{ $t('result_edit.delete_confirm') }}</p>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat :label="$t('result_edit.cancel')" @click="deleteDialog = false" />
          <q-btn
            flat
            color="negative"
            :label="$t('result_edit.delete_confirm_action')"
            :loading="deleting"
            @click="removeResult"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import axios from 'axios'
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { getCompetition, getCompetitionResultTypes } from '@/services/kiti/competitions'
import {
  deleteResult,
  getResult,
  updateResult,
  type ResultImportInput,
} from '@/services/kiti/results'
import type { components } from '@/services/kiti/schema'
import { useAppStore } from '@/stores/app'

type Result = components['schemas']['Result']
type CompetitionResultType = components['schemas']['CompetitionResultType']
type EditablePartial = NonNullable<ResultImportInput['partial']>[number]

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const app = useAppStore()
const result = ref<Result | null>(null)
const competition = ref<Awaited<ReturnType<typeof getCompetition>> | null>(null)
const resultTypes = ref<CompetitionResultType[]>([])
const form = ref<ResultImportInput | null>(null)
const loading = ref(false)
const saving = ref(false)
const deleting = ref(false)
const loadError = ref(false)
const saveError = ref<string | null>(null)
const deleteDialog = ref(false)
let generation = 0

const canEdit = computed(
  () =>
    app.userStatus === 'ready' &&
    app.user.is_authenticated &&
    app.editMode &&
    result.value?.permissions?.update === true,
)
const athleteName = computed(() => {
  const current = result.value
  if (!current) return ''
  if (current.team) return `${t('results.team')}: ${current.last_name ?? ''}`
  return [current.first_name, current.last_name].filter(Boolean).join(' ')
})

function routeResultId(): number | null {
  const rawId = route.params.id
  if (typeof rawId !== 'string' || !/^[1-9]\d*$/.test(rawId)) return null
  const id = Number(rawId)
  return Number.isSafeInteger(id) ? id : null
}

function editableResult(data: Result): ResultImportInput {
  const fields: ResultImportInput = {
    competition: data.competition,
    category: data.category,
    athlete: data.athlete ?? null,
    team_members: data.team_members ?? [],
    first_name: data.first_name ?? null,
    last_name: data.last_name ?? null,
    organization: data.organization ?? null,
    elimination_category: data.elimination_category ?? null,
    result: data.result ?? null,
    decimals: data.decimals ?? 0,
    result_code: data.result_code ?? '',
    position: data.position ?? null,
    position_pre: data.position_pre ?? null,
    approved: data.approved ?? false,
    public: data.public ?? false,
    info: data.info ?? null,
    team: data.team ?? false,
  }
  return {
    ...fields,
    partial: (data.partial ?? []).map(({ type, order, value, decimals, code, time, text }) => ({
      type,
      order,
      value: value ?? null,
      decimals: decimals ?? 0,
      code: code ?? '',
      time: time ?? null,
      text: text ?? null,
    })),
  }
}

async function load() {
  const request = ++generation
  const id = routeResultId()
  result.value = null
  competition.value = null
  form.value = null
  resultTypes.value = []
  loadError.value = false
  loading.value = true
  saveError.value = null
  try {
    if (!id) throw new Error('Invalid result identifier')
    const data = await getResult(id)
    if (request !== generation) return
    result.value = data
    form.value = editableResult(data)
    const competitionData = await getCompetition(data.competition)
    if (request !== generation) return
    competition.value = competitionData
    resultTypes.value = await getCompetitionResultTypes(competitionData.type)
  } catch {
    if (request === generation) loadError.value = true
  } finally {
    if (request === generation) loading.value = false
  }
}

watch(
  () => route.params.id,
  () => void load(),
  { immediate: true },
)
watch(canEdit, (allowed) => {
  if (!allowed) deleteDialog.value = false
})
onUnmounted(() => {
  generation++
})

function addPartial() {
  if (!form.value) return
  const partials = form.value.partial ?? []
  form.value.partial = [
    ...partials,
    { type: 0, order: partials.length + 1, decimals: 0, value: '' },
  ]
}

function removePartial(index: number) {
  if (!form.value?.partial) return
  form.value.partial = form.value.partial.filter((_partial, itemIndex) => itemIndex !== index)
}

function selectedResultType(partial: EditablePartial) {
  return resultTypes.value.find(({ id }) => id === partial.type)?.type
}

function showsPartialValue(partial: EditablePartial) {
  const type = selectedResultType(partial)
  return type === 'value' || type === 'vt'
}

function showsPartialTime(partial: EditablePartial) {
  const type = selectedResultType(partial)
  return type === 'time' || type === 'vt'
}

function showsPartialText(partial: EditablePartial) {
  return selectedResultType(partial) === 'text'
}

function apiErrorMessages(error: unknown): string[] {
  if (
    axios.isAxiosError(error) &&
    error.response?.data &&
    typeof error.response.data === 'object'
  ) {
    return Object.values(error.response.data as Record<string, unknown>).flatMap((value) =>
      Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [],
    )
  }
  return []
}

function validatePartial(partial: EditablePartial): string[] {
  const messages: string[] = []
  if (!partial.type) messages.push(t('result_edit.missing_partial_type'))
  if (!Number.isSafeInteger(partial.order) || partial.order < 1) {
    messages.push(t('result_edit.invalid_partial_order'))
  }
  if (partial.value && !Number.isFinite(Number(partial.value.replace(',', '.')))) {
    messages.push(t('result_edit.invalid_value'))
  }
  if (!Number.isSafeInteger(partial.decimals ?? 0) || (partial.decimals ?? 0) < 0) {
    messages.push(t('result_edit.invalid_decimals'))
  }
  return messages
}

function validate(): boolean {
  if (!form.value) return false
  const messages: string[] = []
  const resultValue = form.value.result?.trim().replace(',', '.') ?? ''
  if (resultValue && !Number.isFinite(Number(resultValue))) {
    messages.push(t('result_edit.invalid_value'))
  }
  if (!resultValue && !form.value.result_code) {
    messages.push(t('result_edit.invalid_value'))
  }
  if (!Number.isSafeInteger(form.value.decimals ?? 0) || (form.value.decimals ?? 0) < 0) {
    messages.push(t('result_edit.invalid_decimals'))
  }
  if (
    [form.value.position, form.value.position_pre].some(
      (position) => position !== null && position !== undefined && !Number.isSafeInteger(position),
    )
  ) {
    messages.push(t('result_edit.invalid_position'))
  }
  messages.push(...(form.value.partial ?? []).flatMap(validatePartial))
  saveError.value = messages.length ? messages.join(' ') : null
  return messages.length === 0
}

async function save() {
  if (!canEdit.value || !form.value || !result.value || saving.value || deleting.value) return
  if (!validate()) return
  const request = generation
  saving.value = true
  try {
    const payload: ResultImportInput = {
      ...form.value,
      result: form.value.result?.trim().replace(',', '.') || null,
      partial: (form.value.partial ?? []).map((partial: EditablePartial) => ({
        ...partial,
        value: partial.value?.trim().replace(',', '.') ?? null,
      })),
    }
    await updateResult(result.value.id, payload)
    if (request === generation) {
      await router.push({
        name: 'competition-details',
        params: { id: result.value.competition },
      })
    }
  } catch (error) {
    if (request === generation) {
      const messages = apiErrorMessages(error)
      saveError.value = messages.length ? messages.join(' ') : t('result_edit.save_error')
    }
  } finally {
    if (request === generation) saving.value = false
  }
}

async function removeResult() {
  if (!canEdit.value || !result.value || deleting.value || saving.value) return
  const request = generation
  deleting.value = true
  try {
    const competitionId = result.value.competition
    await deleteResult(result.value.id)
    if (request === generation) {
      await router.push({ name: 'competition-details', params: { id: competitionId } })
    }
  } catch (error) {
    if (request === generation) {
      const messages = apiErrorMessages(error)
      saveError.value = messages.length ? messages.join(' ') : t('result_edit.delete_error')
      deleteDialog.value = false
    }
  } finally {
    if (request === generation) deleting.value = false
  }
}
</script>

<style scoped>
.result-form {
  display: grid;
  gap: 1rem;
  max-width: 56rem;
}

fieldset {
  display: grid;
  gap: 0.75rem;
  min-width: 0;
  padding: 1rem;
  border: 1px solid currentColor;
}

.partial-fields {
  display: grid;
  gap: 0.75rem;
  min-width: 0;
}

legend {
  padding: 0 0.25rem;
  font-weight: 600;
}

@media (min-width: 900px) {
  .partial-fields {
    grid-template-columns: minmax(9rem, 2fr) repeat(6, minmax(5rem, 1fr)) auto;
    align-items: start;
  }

  .partial-fields > * {
    min-width: 0;
  }
}
</style>
