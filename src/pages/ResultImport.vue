<template>
  <q-page padding :aria-busy="loading || importing">
    <q-breadcrumbs class="q-mb-md">
      <q-breadcrumbs-el :label="$t('event.title', 2)" to="/events" />
      <q-breadcrumbs-el
        v-if="competition?.event && competition.event_info"
        :label="competition.event_info.name"
        :to="{ name: 'event-details', params: { id: competition.event } }"
      />
      <q-breadcrumbs-el
        :label="competition?.name || $t('result_import.title')"
        :to="
          competition ? { name: 'competition-details', params: { id: competition.id } } : undefined
        "
      />
      <q-breadcrumbs-el :label="$t('result_import.title')" />
    </q-breadcrumbs>

    <p v-if="loading" aria-live="polite" aria-atomic="true">{{ $t('result_import.loading') }}</p>
    <q-banner v-else-if="loadError" class="text-negative q-mb-md" role="alert">
      {{ $t('result_import.load_error') }}
      <template #action>
        <q-btn flat :label="$t('retry')" @click="load" />
      </template>
    </q-banner>
    <template v-else-if="competition">
      <h1>{{ $t('result_import.title') }}</h1>
      <h2>{{ competition.name }}</h2>
      <q-banner v-if="!canImport" class="text-negative q-mb-md" role="alert">
        {{ $t('result_import.permission_denied') }}
      </q-banner>
      <template v-else>
        <q-banner v-if="fileError" class="text-negative q-mb-md" role="alert">
          {{ $t(fileError) }}
        </q-banner>
        <form class="import-form" @submit.prevent="importFile">
          <q-file
            v-if="!sourceRows"
            v-model="file"
            outlined
            :label="$t('result_import.file')"
            :hint="$t('result_import.file_hint')"
            accept=".csv,.xls,.xlsx,.ods"
            :disable="importing"
          />
          <div
            v-if="!sourceRows && importFormats.length"
            class="file-types"
            role="radiogroup"
            :aria-label="$t('result_import.file_type')"
          >
            <q-radio v-model="fileType" val="excel" :label="$t('result_import.excel_csv')" />
            <q-radio
              v-for="format in importFormats"
              :key="format.id"
              v-model="fileType"
              :val="format.id"
              :label="$t(format.labelKey)"
            />
          </div>
          <label v-if="selectedFormat?.requiresDefaultCategory" for="import-default-category">
            {{ $t('result_import.default_category') }}
            <select id="import-default-category" v-model="defaultCategory" :disabled="importing">
              <option value="">{{ $t('result_import.select_category') }}</option>
              <option v-for="category in categories" :key="category.id" :value="category.id">
                {{ category.abbreviation }}
              </option>
            </select>
          </label>
          <q-checkbox
            v-model="dryRun"
            :label="$t('result_import.dry_run')"
            :disable="importing || sourceDryRun !== undefined"
          />
          <q-checkbox v-model="publish" :label="$t('result_import.publish')" :disable="importing" />
          <q-btn
            type="submit"
            color="primary"
            :label="$t('result_import.submit')"
            :disable="
              importing ||
              (!sourceRows &&
                (!file || (selectedFormat?.requiresDefaultCategory && !defaultCategory)))
            "
          />
        </form>

        <section
          v-if="importedRows.length"
          class="import-results"
          aria-labelledby="import-results-heading"
          :aria-busy="importing"
        >
          <h2 id="import-results-heading">{{ $t('result_import.results') }}</h2>
          <p aria-live="polite" aria-atomic="true">
            {{ $t('result_import.count', { count: importedRows.length }) }}
            <template v-if="importing">
              —
              {{ $t('result_import.progress', { current: processed, total: importedRows.length }) }}
            </template>
          </p>
          <div class="table-scroll">
            <table>
              <caption class="visually-hidden">
                {{
                  $t('result_import.results')
                }}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{{ $t('result_import.status') }}</th>
                  <th scope="col">{{ $t('result_import.athlete_or_team_id') }}</th>
                  <th scope="col">{{ $t('result_import.athlete_or_team_members') }}</th>
                  <th scope="col">{{ $t('results.category') }}</th>
                  <th scope="col">{{ $t('results.result') }}</th>
                  <th scope="col">{{ $t('result_import.warnings') }}</th>
                  <th scope="col">{{ $t('result_import.errors') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, index) in importedRows"
                  :key="index"
                  class="import-row"
                  tabindex="0"
                  @click="selectedRow = index"
                  @keydown.enter.self="selectedRow = index"
                  @keydown.space.self.prevent="selectedRow = index"
                >
                  <td>
                    <q-btn
                      flat
                      no-caps
                      color="primary"
                      :label="$t(row.status)"
                      :aria-label="
                        $t('result_import.open_row', { row: index + 1, status: $t(row.status) })
                      "
                      @click.stop="selectedRow = index"
                    />
                  </td>
                  <template v-if="row.team">
                    <td>{{ row.data.team_name || '—' }}</td>
                    <td>
                      <ul v-if="teamMemberNames(row).length">
                        <li
                          v-for="(member, memberIndex) in teamMemberNames(row)"
                          :key="memberIndex"
                        >
                          {{ member }}
                        </li>
                      </ul>
                      <span v-else>—</span>
                    </td>
                  </template>
                  <template v-else>
                    <td>{{ row.data.sport_id }}</td>
                    <td>
                      {{ [row.data.first_name, row.data.last_name].filter(Boolean).join(' ') }}
                    </td>
                  </template>
                  <td>{{ row.data.category }}</td>
                  <td>{{ row.data.result_code || row.data.result }}</td>
                  <td>
                    <ul v-if="row.warnings.length">
                      <li v-for="warning in row.warnings" :key="warning">{{ warning }}</li>
                    </ul>
                  </td>
                  <td>
                    <ul v-if="row.errors.length">
                      <li v-for="error in row.errors" :key="error">{{ error }}</li>
                    </ul>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <q-dialog
            :model-value="selectedRow !== null"
            @update:model-value="!$event && (selectedRow = null)"
          >
            <q-card
              v-if="selectedRow !== null && importedRows[selectedRow]"
              class="import-detail"
              role="dialog"
              aria-labelledby="import-detail-title"
            >
              <q-card-section>
                <h2 id="import-detail-title" class="text-h6 q-my-none">
                  {{ $t('result_import.row_details', { row: selectedRow + 1 }) }}
                </h2>
              </q-card-section>
              <q-card-section class="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{{ $t('result_import.field') }}</th>
                      <th scope="col">{{ $t('result_import.imported_value') }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(value, key) in importedRows[selectedRow]!.sourceData" :key="key">
                      <th scope="row">{{ key }}</th>
                      <td>{{ value }}</td>
                    </tr>
                  </tbody>
                </table>
              </q-card-section>
              <q-card-actions align="right">
                <q-btn
                  flat
                  color="primary"
                  :label="$t('results.close')"
                  @click="selectedRow = null"
                />
              </q-card-actions>
            </q-card>
          </q-dialog>
        </section>

        <div v-if="finished" class="row q-gutter-sm q-mt-md">
          <q-btn
            outline
            :to="{ name: 'competition-details', params: { id: competition.id } }"
            :label="$t('result_import.show_results')"
          />
          <q-btn outline :label="$t('result_import.debug_excel')" @click="downloadDebugExcel" />
        </div>
      </template>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import axios from 'axios'
import * as XLSX from 'xlsx'
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { createExternalAthlete, searchResultImportAthletes } from '@/services/kiti/athletes'
import {
  getAllReferenceItems,
  getCompetition,
  getCompetitionResultTypes,
} from '@/services/kiti/competitions'
import {
  createImportedResult,
  getCompetitionRawResults,
  type ResultImportInput,
  updateResult,
} from '@/services/kiti/results'
import type { components } from '@/services/kiti/schema'
import { useAppStore } from '@/stores/app'
import { readSpreadsheetFile, type ResultImportRow } from '@/utils/resultImport'
import { getResultImportFormats } from '@/features/registry'
import { getActiveOrganizationProfile } from '@/organization/active'

type Competition = Awaited<ReturnType<typeof getCompetition>>
type Category = components['schemas']['Category']
type Organization = components['schemas']['Organization']
type CompetitionResultType = components['schemas']['CompetitionResultType']
type ExistingResult = components['schemas']['Result']
type Athlete = Awaited<ReturnType<typeof searchResultImportAthletes>>[number]
type ResultPartial = NonNullable<ResultImportInput['partial']>[number]

interface ImportLine {
  data: ResultImportRow
  sourceData: ResultImportRow
  team: boolean
  teamMembers?: string[]
  status: string
  errors: string[]
  warnings: string[]
  athleteInfo?: Athlete['info']
  athlete?: Athlete
}

const route = useRoute()
const props = withDefaults(
  defineProps<{
    competitionId?: number | undefined
    sourceRows?: ResultImportRow[] | undefined
    sourceDryRun?: boolean | undefined
  }>(),
  { competitionId: undefined, sourceRows: undefined, sourceDryRun: undefined },
)
const { t, locale } = useI18n()
const app = useAppStore()
const competition = ref<Competition | null>(null)
const categories = ref<Category[]>([])
const organizations = ref<Organization[]>([])
const resultTypes = ref<CompetitionResultType[]>([])
const existingResults = ref<ExistingResult[]>([])
const file = ref<File | null>(null)
/** Formats the organization's features add to the default spreadsheet import. */
const importFormats = getResultImportFormats(getActiveOrganizationProfile())
const fileType = ref('excel')
const selectedFormat = computed(() => importFormats.find((format) => format.id === fileType.value))
const defaultCategory = ref<number | ''>('')
const dryRun = ref(props.sourceDryRun ?? false)
const publish = ref(false)
const importedRows = ref<ImportLine[]>([])
const selectedRow = ref<number | null>(null)
const loading = ref(false)
const importing = ref(false)
const finished = ref(false)
const loadError = ref(false)
const fileError = ref<string | null>(null)
const processed = ref(0)
let generation = 0

const canImport = computed(
  () =>
    app.userStatus === 'ready' &&
    app.user.is_authenticated &&
    app.editMode &&
    competition.value?.permissions?.update === true,
)

function routeCompetitionId(): number | null {
  if (props.competitionId !== undefined) {
    return Number.isSafeInteger(props.competitionId) && props.competitionId > 0
      ? props.competitionId
      : null
  }
  const rawId = route.params.id
  if (typeof rawId !== 'string' || !/^[1-9]\d*$/.test(rawId)) return null
  const id = Number(rawId)
  return Number.isSafeInteger(id) ? id : null
}

async function load() {
  const request = ++generation
  const id = routeCompetitionId()
  selectedRow.value = null
  competition.value = null
  loadError.value = false
  loading.value = true
  try {
    if (!id) throw new Error('Invalid competition identifier')
    const data = await getCompetition(id)
    if (request !== generation) return
    const [categoryData, resultTypeData, organizationData, resultData] = await Promise.all([
      data.type_info.sport == null
        ? Promise.resolve([])
        : getAllReferenceItems<Category>('categories/', { sport: data.type_info.sport }),
      getCompetitionResultTypes(data.type),
      getAllReferenceItems<Organization>('organizations/', { historical: false }),
      getCompetitionRawResults(id),
    ])
    if (request !== generation) return
    competition.value = data
    categories.value = categoryData.filter((category) => !category.historical)
    resultTypes.value = resultTypeData
    organizations.value = organizationData
    existingResults.value = resultData
  } catch {
    if (request === generation) loadError.value = true
  } finally {
    if (request === generation) loading.value = false
  }
}

watch([() => props.competitionId, () => route.params.id, locale], () => void load(), {
  immediate: true,
})
onUnmounted(() => {
  generation++
})

function findOrganization(value: string): Organization[] {
  const normalized = value.trim().toLocaleLowerCase()
  if (!normalized) return []
  const exact = organizations.value.filter(
    (organization) =>
      organization.abbreviation === value || organization.name.toLocaleLowerCase() === normalized,
  )
  if (exact.length) return exact
  const insensitive = organizations.value.filter(
    (organization) => organization.abbreviation.toLocaleLowerCase() === normalized,
  )
  return insensitive.length === 1 ? insensitive : []
}

function addWarning(line: ImportLine, key: string, value?: string) {
  if (!value) return
  const required = value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  const competitionDate = competition.value?.date_start ?? ''
  const athleteInfo = line.athleteInfo ?? []
  for (const requirement of required) {
    const valid = athleteInfo.some(
      (item) =>
        item.type === requirement &&
        (!item.date_start || item.date_start <= competitionDate) &&
        (!item.date_end || item.date_end >= competitionDate),
    )
    if (!valid) line.warnings.push(t(key, { requirement }))
  }
}

function checkRequirements(line: ImportLine, athlete: Athlete) {
  line.athleteInfo = athlete.info
  addWarning(line, 'result_import.requirement_level', competition.value?.level_info.requirements)
  addWarning(line, 'result_import.requirement_type', competition.value?.type_info.requirements)
}

function athleteWarnings(line: ImportLine, athlete: Athlete) {
  line.athlete = athlete
  checkRequirements(line, athlete)
  line.data.sport_id ??= athlete.sport_id ?? ''
  if (line.data.first_name && line.data.first_name !== athlete.first_name) {
    line.warnings.push(t('result_import.first_name_mismatch'))
  }
  if (line.data.last_name && line.data.last_name !== athlete.last_name) {
    line.warnings.push(t('result_import.last_name_mismatch'))
  }
  line.data.first_name = athlete.first_name
  line.data.last_name = athlete.last_name
}

type AthleteResolution = { athlete: Athlete | null; warning?: string }
type TeamMemberRequest = {
  sportId: string
  firstName: string
  lastName: string
  organizationText: string
  missingMessage: string
}

type AthleteSearchQuery = Parameters<typeof searchResultImportAthletes>[0]

function athleteSearchQuery(
  sportId: string,
  firstName: string,
  lastName: string,
  organization: ReturnType<typeof findOrganization>[number] | undefined,
): AthleteSearchQuery | null {
  if (sportId) return { sport_id: sportId }
  if (organization && firstName && lastName) {
    return {
      first_name: firstName,
      last_name: lastName,
      organization__id: organization.id,
    }
  }
  return null
}

function selectAthleteMatch(
  matches: Athlete[],
  organization: ReturnType<typeof findOrganization>[number] | undefined,
) {
  return matches.length === 1 || (organization?.external && matches.length > 1) ? matches[0]! : null
}

function canCreateExternalAthlete(
  organization: ReturnType<typeof findOrganization>[number] | undefined,
  firstName: string,
  lastName: string,
) {
  return Boolean(organization?.external && firstName && lastName)
}

async function resolveAthlete(
  sportId: string,
  firstName: string,
  lastName: string,
  organizationText: string,
  request: number,
): Promise<AthleteResolution> {
  const matchingOrganizations = findOrganization(organizationText)
  const organization = matchingOrganizations.length === 1 ? matchingOrganizations[0] : undefined
  const query = athleteSearchQuery(sportId, firstName, lastName, organization)
  if (!query) return { athlete: null }
  const matches = await searchResultImportAthletes(query)
  if (request !== generation || !canImport.value) return { athlete: null }
  const matchedAthlete = selectAthleteMatch(matches, organization)
  if (matchedAthlete) return { athlete: matchedAthlete }
  if (matches.length > 0) return { athlete: null }
  const canCreateExternal = canCreateExternalAthlete(organization, firstName, lastName)
  const warning =
    dryRun.value && canCreateExternal
      ? 'result_import.external_athlete_preview_unavailable'
      : undefined
  if (dryRun.value || !canCreateExternal || !organization) {
    return warning ? { athlete: null, warning } : { athlete: null }
  }
  const athlete = await createExternalAthlete({
    first_name: firstName,
    last_name: lastName,
    organization: organization.id,
    gender: 'U',
  })
  return warning ? { athlete, warning } : { athlete }
}

function isTeamLine(line: ImportLine) {
  return (
    Boolean(line.data.team_members) ||
    ['a', 'b', 'c'].some((suffix) =>
      Boolean(line.data[`sport_id_${suffix}`] || line.data[`first_name_${suffix}`]),
    )
  )
}

function teamMemberNames(line: ImportLine): string[] {
  if (line.teamMembers) return line.teamMembers
  if (line.data.team_members) {
    return line.data.team_members
      .split(/[&;,]+/)
      .map((id) => id.trim())
      .filter(Boolean)
  }
  return ['a', 'b', 'c'].flatMap((suffix) => {
    const name = [line.data[`first_name_${suffix}`], line.data[`last_name_${suffix}`]]
      .filter(Boolean)
      .join(' ')
    const identifier = line.data[`sport_id_${suffix}`]
    return name || identifier ? [name || identifier!] : []
  })
}

async function resolveTeamMembers(line: ImportLine, request: number): Promise<Athlete[]> {
  let memberRequests: TeamMemberRequest[]
  if (line.data.team_members) {
    const sportIds = line.data.team_members
      .split(/[&;,]+/)
      .map((id) => id.trim())
      .filter(Boolean)
    if (sportIds.length < 2) line.errors.push(t('result_import.team_min_size'))
    memberRequests = sportIds.map((sportId) => ({
      sportId,
      firstName: '',
      lastName: '',
      organizationText: line.data.organization ?? '',
      missingMessage: t('result_import.team_member', { sportId }),
    }))
  } else {
    memberRequests = ['a', 'b', 'c'].flatMap((suffix) => {
      const sportId = line.data[`sport_id_${suffix}`] ?? ''
      const firstName = line.data[`first_name_${suffix}`] ?? ''
      const lastName = line.data[`last_name_${suffix}`] ?? ''
      if (!sportId && !firstName && !lastName) return []
      return [
        {
          sportId,
          firstName,
          lastName,
          organizationText: line.data[`organization_${suffix}`] || line.data.organization || '',
          missingMessage: t('result_import.team_member_missing'),
        },
      ]
    })
  }

  const resolutions = await Promise.all(
    memberRequests.map((member) =>
      resolveAthlete(
        member.sportId,
        member.firstName,
        member.lastName,
        member.organizationText,
        request,
      ),
    ),
  )
  const members: Athlete[] = []
  line.teamMembers = resolutions.map(({ athlete }, index) => {
    const member = memberRequests[index]!
    return athlete
      ? [athlete.first_name, athlete.last_name].filter(Boolean).join(' ') || member.sportId
      : [member.firstName, member.lastName].filter(Boolean).join(' ') || member.sportId
  })
  resolutions.forEach(({ athlete, warning }, index) => {
    if (warning) line.warnings.push(t(warning))
    if (athlete) members.push(athlete)
    else line.errors.push(memberRequests[index]!.missingMessage)
  })
  return members
}

function parsePartialResult(
  line: ImportLine,
  key: string,
  rawValue: string,
  team: boolean,
): ResultPartial | null {
  const [abbreviation, orderText, extra] = key.split('-')
  if (!abbreviation || !orderText || extra !== undefined) return null
  const type = resultTypes.value.find(
    (item) => item.abbreviation.toLowerCase() === abbreviation.toLowerCase(),
  )
  if (!type) return null
  const order = Number(orderText)
  if (!Number.isSafeInteger(order) || order < 1) {
    line.errors.push(t('result_import.invalid_partial_order'))
    return null
  }
  const normalized = rawValue.replace(',', '.')
  const numericValue = Number(normalized)
  const partial: ResultPartial =
    normalized && Number.isFinite(numericValue)
      ? {
          type: type.id,
          order,
          decimals: decimalPlaces(normalized),
          value: String(numericValue),
        }
      : { type: type.id, order, decimals: decimalPlaces(normalized), text: rawValue }
  validatePartialRange(line, type, partial, team)
  return partial
}

function validatePartialRange(
  line: ImportLine,
  type: CompetitionResultType,
  partial: ResultPartial,
  team: boolean,
) {
  if (!('value' in partial) || !partial.value || team) return
  const resultValue = Number(partial.value)
  if (type.max_result && resultValue > Number(type.max_result)) {
    line.errors.push(t('result_import.partial_too_high'))
  }
  if (type.min_result && resultValue < Number(type.min_result)) {
    line.errors.push(t('result_import.partial_too_low'))
  }
}

function parsePartialResults(line: ImportLine, payload: ResultImportInput, team: boolean) {
  payload.partial = Object.entries(line.data).flatMap(([key, rawValue]) => {
    const partial = parsePartialResult(line, key, rawValue, team)
    return partial ? [partial] : []
  })
}

function createResultPayload(competitionId: number, categoryId: number, team: boolean) {
  return {
    competition: competitionId,
    category: categoryId,
    team,
    first_name: null,
    last_name: null,
    organization: null,
    athlete: null,
    team_members: [],
    result: null,
    result_code: '',
    decimals: 0,
    position: null,
    position_pre: null,
    elimination_category: null,
    info: null,
    public: publish.value,
    dry_run: dryRun.value,
    partial: [],
  } satisfies ResultImportInput
}

function decimalPlaces(value: string) {
  const decimalIndex = value.indexOf('.')
  return decimalIndex < 0 ? 0 : value.length - decimalIndex - 1
}

function validateResultValue(
  line: ImportLine,
  payload: ResultImportInput,
  team: boolean,
  currentCompetition: Competition,
) {
  const rawValue = line.data.result?.replace(',', '.') ?? ''
  if (!rawValue) {
    if (!line.data.result_code) line.errors.push(t('result_import.result_missing'))
    return
  }
  const value = Number(rawValue)
  if (!Number.isFinite(value)) {
    line.errors.push(t('result_import.invalid_result'))
    return
  }
  payload.result = String(value)
  payload.decimals = decimalPlaces(rawValue)
  const { max_result: maximum, min_result: minimum } = currentCompetition.type_info
  if (!team && maximum && value > Number(maximum)) {
    line.errors.push(t('result_import.result_too_high'))
  }
  if (!team && minimum && value < Number(minimum)) {
    line.errors.push(t('result_import.result_too_low'))
  }
}

function validateResultCode(line: ImportLine, payload: ResultImportInput) {
  const resultCode = line.data.result_code
  if (resultCode && resultCode.length > 3) {
    line.errors.push(t('result_import.result_code_too_long'))
  } else if (resultCode) {
    payload.result_code = resultCode
  }
}

function validatePositions(line: ImportLine, payload: ResultImportInput) {
  for (const [key, target] of [
    ['position', 'position'],
    ['position_pre', 'position_pre'],
  ] as const) {
    const value = line.data[key]
    if (!value) continue
    const number = Number(value)
    if (!Number.isSafeInteger(number)) {
      const errorKey =
        key === 'position' ? 'result_import.invalid_position' : 'result_import.invalid_position_pre'
      line.errors.push(t(errorKey))
      continue
    }
    payload[target] = number
  }
}

function validateEliminationCategory(line: ImportLine, payload: ResultImportInput) {
  if (!line.data.elimination_category) return
  const matches = categories.value.filter(
    (item) => item.abbreviation === line.data.elimination_category,
  )
  if (matches.length === 1) {
    payload.elimination_category = matches[0]!.id
  } else {
    line.errors.push(t('result_import.elimination_category_invalid'))
  }
}

function validateOrganization(line: ImportLine, payload: ResultImportInput, team: boolean) {
  if (!line.data.organization) {
    line.errors.push(t('result_import.organization_missing'))
    return
  }
  const matches = findOrganization(line.data.organization)
  if (matches.length !== 1) {
    line.errors.push(t('result_import.organization_invalid'))
    return
  }
  const organization = matches[0]!
  payload.organization = organization.id
  if (
    !team &&
    line.athlete &&
    organization.id !== line.athlete.organization &&
    !line.athlete.additional_organizations?.includes(organization.id)
  ) {
    line.warnings.push(t('result_import.organization_mismatch'))
  }
}

function importCategory(line: ImportLine, team: boolean) {
  const category = findCategory(line.data.category, line.data.wtype)
  if (category.length !== 1) {
    const errorKey = category.length
      ? 'result_import.category_ambiguous'
      : 'result_import.category_missing'
    line.errors.push(t(errorKey))
    return null
  }
  const selectedCategory = category[0]!
  if (
    line.data.category &&
    Boolean(selectedCategory.team) !== team &&
    (team || selectedCategory.team)
  ) {
    line.errors.push(t('result_import.category_team_mismatch'))
  }
  return selectedCategory
}

async function addTeamMembers(line: ImportLine, payload: ResultImportInput, request: number) {
  payload.last_name = line.data.team_name || ''
  const members = await resolveTeamMembers(line, request)
  payload.team_members = members.map((member) => member.id)
  for (const member of members) checkRequirements(line, member)
}

async function addIndividualAthlete(line: ImportLine, payload: ResultImportInput, request: number) {
  const resolution = await resolveAthlete(
    line.data.sport_id ?? '',
    line.data.first_name ?? '',
    line.data.last_name ?? '',
    line.data.organization ?? '',
    request,
  )
  if (resolution.warning) line.warnings.push(t(resolution.warning))
  if (!resolution.athlete) {
    line.errors.push(t('result_import.athlete_not_found'))
    return
  }
  payload.athlete = resolution.athlete.id
  athleteWarnings(line, resolution.athlete)
}

function validateResultDetails(
  line: ImportLine,
  payload: ResultImportInput,
  team: boolean,
  currentCompetition: Competition,
) {
  validateResultValue(line, payload, team, currentCompetition)
  validateResultCode(line, payload)
  validatePositions(line, payload)
  validateEliminationCategory(line, payload)
  validateInfo(line, payload)
  validateOrganization(line, payload, team)
  parsePartialResults(line, payload, team)
}

function validateInfo(line: ImportLine, payload: ResultImportInput) {
  const info = line.data.info
  if (!info) return
  if (info.length > 100) {
    line.errors.push(t('result_import.info_too_long'))
    return
  }
  payload.info = info
}

async function buildResult(line: ImportLine, request: number): Promise<ResultImportInput | null> {
  const currentCompetition = competition.value
  if (!currentCompetition) throw new Error('Competition data is unavailable')
  let team = isTeamLine(line)
  const selectedCategory = importCategory(line, team)
  if (!selectedCategory) return null
  if (!line.data.category && selectedFormat.value?.requiresDefaultCategory) {
    team = Boolean(selectedCategory.team)
  }
  const payload = createResultPayload(currentCompetition.id, selectedCategory.id, team)
  if (team) {
    await addTeamMembers(line, payload, request)
  } else {
    await addIndividualAthlete(line, payload, request)
  }
  validateResultDetails(line, payload, team, currentCompetition)
  return line.errors.length ? null : payload
}

function findCategory(categoryName: string | undefined, weaponType: string | undefined) {
  if (!categoryName && selectedFormat.value?.requiresDefaultCategory && defaultCategory.value) {
    return categories.value.filter((item) => item.id === defaultCategory.value)
  }
  if (!categoryName) return []
  const abbreviation = weaponType ? `${categoryName} (${weaponType})` : categoryName
  return categories.value.filter((item) => item.abbreviation === abbreviation)
}

function apiErrorMessages(error: unknown): string[] {
  if (
    axios.isAxiosError(error) &&
    error.response?.data &&
    typeof error.response.data === 'object'
  ) {
    const messages = Object.values(error.response.data as Record<string, unknown>).flatMap(
      (value) =>
        Array.isArray(value)
          ? value.filter((item): item is string => typeof item === 'string')
          : [],
    )
    if (messages.length) return messages
  }
  return [t('result_import.api_error')]
}

async function processLine(line: ImportLine, request: number) {
  try {
    const payload = await buildResult(line, request)
    if (request !== generation || !canImport.value) return
    if (!payload) {
      line.status = 'result_import.failed'
      return
    }
    const duplicates = existingResults.value.filter((result) =>
      payload.team
        ? result.team === true &&
          result.last_name === payload.last_name &&
          result.category === payload.category
        : result.athlete === payload.athlete && result.category === payload.category,
    )
    if (duplicates.length > 1) {
      line.errors.push(t('result_import.duplicate_ambiguous'))
      line.status = 'result_import.failed'
      return
    }
    const saved =
      duplicates.length === 1
        ? await updateResult(duplicates[0]!.id, payload)
        : await createImportedResult(payload)
    if (!dryRun.value) {
      if (duplicates.length === 1) {
        const index = existingResults.value.findIndex((result) => result.id === saved.id)
        if (index >= 0) existingResults.value[index] = saved
      } else {
        existingResults.value.push(saved)
      }
    }
    line.status = dryRun.value ? 'result_import.previewed' : 'result_import.success'
  } catch (error) {
    line.errors.push(...apiErrorMessages(error))
    line.status = 'result_import.failed'
  }
}

function processImportRows(rows: ImportLine[], request: number) {
  return rows.reduce(
    (previous, row) =>
      previous.then(async () => {
        if (request !== generation || !canImport.value) return
        await processLine(row, request)
        if (request !== generation || !canImport.value) return
        processed.value++
      }),
    Promise.resolve(),
  )
}

async function readImportRows() {
  if (props.sourceRows) return props.sourceRows
  const selectedFile = file.value
  if (!selectedFile) return
  const filename = selectedFile.name.toLowerCase()
  const format = selectedFormat.value
  const extensions = format?.extensions ?? ['.csv', '.xls', '.xlsx', '.ods']
  if (!extensions.some((extension) => filename.endsWith(extension))) {
    fileError.value = format?.invalidFileKey ?? 'result_import.invalid_file'
    return
  }
  if (format) return format.read(selectedFile)
  return readSpreadsheetFile(
    selectedFile,
    resultTypes.value.map((type) => type.abbreviation),
  )
}

async function importFile() {
  if ((!file.value && !props.sourceRows) || importing.value || !canImport.value) return
  const request = generation
  selectedRow.value = null
  fileError.value = null
  finished.value = false
  processed.value = 0
  importing.value = true
  try {
    const rows = await readImportRows()
    if (request !== generation || !canImport.value) return
    if (!rows) return
    if (!rows.length) {
      fileError.value = 'result_import.no_rows'
      return
    }
    importedRows.value = rows.map((data) => {
      const line: ImportLine = {
        data: { ...data },
        sourceData: { ...data },
        team: false,
        status: 'result_import.pending',
        errors: [],
        warnings: [],
      }
      line.team =
        isTeamLine(line) ||
        Boolean(data.team_name) ||
        findCategory(data.category, data.wtype).some((category) => category.team)
      return line
    })
    await processImportRows(importedRows.value, request)
    if (request !== generation || !canImport.value) return
    finished.value = true
  } catch {
    fileError.value = 'result_import.file_read_error'
  } finally {
    importing.value = false
  }
}

function downloadDebugExcel() {
  const debugRows = importedRows.value.map((row) => ({
    ...row.data,
    status: t(row.status),
    warning: row.warnings.join('; '),
    error: row.errors.join('; '),
  }))
  const sheet = XLSX.utils.json_to_sheet(debugRows)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, 'debug')
  XLSX.writeFile(workbook, 'debug.xlsx')
}
</script>

<style scoped>
.import-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
  align-items: start;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.file-types {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
}

label select {
  display: block;
  width: 100%;
  min-height: 2.5rem;
  font: inherit;
}

.table-scroll {
  overflow-x: auto;
}

.import-row {
  cursor: pointer;
}

.import-row:hover {
  background: rgb(128 128 128 / 12%);
}

.import-row:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}

.import-detail {
  width: min(45rem, 90vw);
  overflow-wrap: anywhere;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: 0.5rem;
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid currentColor;
}

ul {
  margin: 0;
  padding-left: 1.25rem;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
