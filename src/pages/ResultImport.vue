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

    <p v-if="loading" role="status">{{ $t('result_import.loading') }}</p>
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
            v-if="!sourceRows"
            class="file-types"
            role="radiogroup"
            :aria-label="$t('result_import.file_type')"
          >
            <q-radio v-model="fileType" val="excel" :label="$t('result_import.excel_csv')" />
            <q-radio v-model="fileType" val="sius" label="SIUS CSV" />
          </div>
          <label v-if="fileType === 'sius'" for="sius-category">
            {{ $t('result_import.default_category') }}
            <select id="sius-category" v-model="defaultCategory" :disabled="importing">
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
              importing || (!sourceRows && (!file || (fileType === 'sius' && !defaultCategory)))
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
          <p role="status">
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
                  <th scope="col">{{ $t('athlete_page.sport_id') }}</th>
                  <th scope="col">{{ $t('name') }}</th>
                  <th scope="col">{{ $t('results.category') }}</th>
                  <th scope="col">{{ $t('results.result') }}</th>
                  <th scope="col">{{ $t('result_import.warnings') }}</th>
                  <th scope="col">{{ $t('result_import.errors') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, index) in importedRows" :key="index">
                  <td>{{ $t(row.status) }}</td>
                  <td>{{ row.data.sport_id }}</td>
                  <td>{{ [row.data.first_name, row.data.last_name].filter(Boolean).join(' ') }}</td>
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
import { readSiusFile, readSpreadsheetFile, type ResultImportRow } from '@/utils/resultImport'

type Competition = Awaited<ReturnType<typeof getCompetition>>
type Category = components['schemas']['Category']
type Organization = components['schemas']['Organization']
type CompetitionResultType = components['schemas']['CompetitionResultType']
type ExistingResult = components['schemas']['Result']
type Athlete = Awaited<ReturnType<typeof searchResultImportAthletes>>[number]

interface ImportLine {
  data: ResultImportRow
  status: string
  errors: string[]
  warnings: string[]
  athleteInfo?: Athlete['info']
  athlete?: Athlete
}

const route = useRoute()
const props = defineProps<{
  competitionId?: number
  sourceRows?: ResultImportRow[]
  sourceDryRun?: boolean
}>()
const { t, locale } = useI18n()
const app = useAppStore()
const competition = ref<Competition | null>(null)
const categories = ref<Category[]>([])
const organizations = ref<Organization[]>([])
const resultTypes = ref<CompetitionResultType[]>([])
const existingResults = ref<ExistingResult[]>([])
const file = ref<File | null>(null)
const fileType = ref<'excel' | 'sius'>('excel')
const defaultCategory = ref<number | ''>('')
const dryRun = ref(props.sourceDryRun ?? false)
const publish = ref(false)
const importedRows = ref<ImportLine[]>([])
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
  if (line.data.sport_id === undefined) line.data.sport_id = athlete.sport_id ?? ''
  if (line.data.first_name && line.data.first_name !== athlete.first_name) {
    line.warnings.push(t('result_import.first_name_mismatch'))
  }
  if (line.data.last_name && line.data.last_name !== athlete.last_name) {
    line.warnings.push(t('result_import.last_name_mismatch'))
  }
  line.data.first_name = athlete.first_name
  line.data.last_name = athlete.last_name
}

async function resolveAthlete(
  line: ImportLine,
  sportId: string,
  firstName: string,
  lastName: string,
  organizationText: string,
  request: number,
): Promise<Athlete | null> {
  const matchingOrganizations = findOrganization(organizationText)
  const organization = matchingOrganizations.length === 1 ? matchingOrganizations[0] : undefined
  const query = sportId
    ? { sport_id: sportId }
    : organization && firstName && lastName
      ? {
          first_name: firstName,
          last_name: lastName,
          organization__id: organization.id,
        }
      : null
  if (!query) return null
  const matches = await searchResultImportAthletes(query)
  if (request !== generation || !canImport.value) return null
  if (matches.length === 1 || (organization?.external && matches.length > 1)) return matches[0]!
  if (matches.length > 1) return null
  if (dryRun.value && organization?.external && firstName && lastName) {
    line.warnings.push(t('result_import.external_athlete_preview_unavailable'))
  }
  if (!dryRun.value && organization?.external && firstName && lastName) {
    return await createExternalAthlete({
      first_name: firstName,
      last_name: lastName,
      organization: organization.id,
    })
  }
  return null
}

function parsePartialResults(line: ImportLine, payload: ResultImportInput, team: boolean) {
  const partials: NonNullable<ResultImportInput['partial']> = []
  for (const [key, rawValue] of Object.entries(line.data)) {
    const [abbreviation, orderText, extra] = key.split('-')
    if (!abbreviation || !orderText || extra !== undefined) continue
    const type = resultTypes.value.find(
      (item) => item.abbreviation.toLowerCase() === abbreviation.toLowerCase(),
    )
    if (!type) continue
    const order = Number(orderText)
    if (!Number.isSafeInteger(order) || order < 1) {
      line.errors.push(t('result_import.invalid_partial_order'))
      continue
    }
    const normalized = rawValue.replace(',', '.')
    const numericValue = Number(normalized)
    const partial: NonNullable<ResultImportInput['partial']>[number] = {
      type: type.id,
      order,
      decimals: normalized.includes('.') ? normalized.split('.')[1]!.length : 0,
      ...(normalized && Number.isFinite(numericValue)
        ? { value: String(numericValue) }
        : { text: rawValue }),
    }
    if ('value' in partial && partial.value && !team) {
      const resultValue = Number(partial.value)
      if (type.max_result && resultValue > Number(type.max_result)) {
        line.errors.push(t('result_import.partial_too_high'))
      }
      if (type.min_result && resultValue < Number(type.min_result)) {
        line.errors.push(t('result_import.partial_too_low'))
      }
    }
    partials.push(partial)
  }
  payload.partial = partials
}

async function buildResult(line: ImportLine, request: number): Promise<ResultImportInput | null> {
  const currentCompetition = competition.value
  if (!currentCompetition) throw new Error('Competition data is unavailable')

  const team =
    Boolean(line.data.team_members) ||
    ['a', 'b', 'c'].some((suffix) =>
      Boolean(line.data[`sport_id_${suffix}`] || line.data[`first_name_${suffix}`]),
    )
  const categoryName = line.data.category
  const category =
    !categoryName && fileType.value === 'sius' && defaultCategory.value
      ? categories.value.filter((item) => item.id === defaultCategory.value)
      : categoryName
        ? categories.value.filter((item) =>
            line.data.wtype
              ? item.abbreviation === `${categoryName} (${line.data.wtype})`
              : item.abbreviation === categoryName,
          )
        : []
  if (category.length !== 1) {
    line.errors.push(
      t(category.length ? 'result_import.category_ambiguous' : 'result_import.category_missing'),
    )
    return null
  }
  if (Boolean(category[0]!.team) !== team && (team || category[0]!.team)) {
    line.errors.push(t('result_import.category_team_mismatch'))
  }

  const payload: ResultImportInput = {
    competition: currentCompetition.id,
    category: category[0]!.id,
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
  }
  if (team) {
    payload.last_name = line.data.team_name || ''
  } else {
    const athlete = await resolveAthlete(
      line,
      line.data.sport_id ?? '',
      line.data.first_name ?? '',
      line.data.last_name ?? '',
      line.data.organization ?? '',
      request,
    )
    if (!athlete) {
      line.errors.push(t('result_import.athlete_not_found'))
    } else {
      payload.athlete = athlete.id
      athleteWarnings(line, athlete)
    }
  }

  if (team) {
    const members: Athlete[] = []
    if (line.data.team_members) {
      const sportIds = line.data.team_members
        .split(/[&;,]+/)
        .map((id) => id.trim())
        .filter(Boolean)
      if (sportIds.length < 2) line.errors.push(t('result_import.team_min_size'))
      for (const sportId of sportIds) {
        const athlete = await resolveAthlete(
          line,
          sportId,
          '',
          '',
          line.data.organization ?? '',
          request,
        )
        if (athlete) members.push(athlete)
        else line.errors.push(t('result_import.team_member', { sportId }))
      }
    } else {
      for (const suffix of ['a', 'b', 'c']) {
        const sportId = line.data[`sport_id_${suffix}`] ?? ''
        const firstName = line.data[`first_name_${suffix}`] ?? ''
        const lastName = line.data[`last_name_${suffix}`] ?? ''
        if (!sportId && !firstName && !lastName) continue
        const athlete = await resolveAthlete(
          line,
          sportId,
          firstName,
          lastName,
          line.data[`organization_${suffix}`] || line.data.organization || '',
          request,
        )
        if (athlete) members.push(athlete)
        else line.errors.push(t('result_import.team_member_missing'))
      }
    }
    payload.team_members = members.map((member) => member.id)
    for (const member of members) checkRequirements(line, member)
  }

  const resultValue = line.data.result?.replace(',', '.') ?? ''
  if (resultValue) {
    const numericValue = Number(resultValue)
    if (!Number.isFinite(numericValue)) {
      line.errors.push(t('result_import.invalid_result'))
    } else {
      payload.result = String(numericValue)
      payload.decimals = resultValue.includes('.') ? resultValue.split('.')[1]!.length : 0
      const maximum = currentCompetition.type_info.max_result
      const minimum = currentCompetition.type_info.min_result
      if (!team && maximum && numericValue > Number(maximum)) {
        line.errors.push(t('result_import.result_too_high'))
      }
      if (!team && minimum && numericValue < Number(minimum)) {
        line.errors.push(t('result_import.result_too_low'))
      }
    }
  } else if (!line.data.result_code) {
    line.errors.push(t('result_import.result_missing'))
  }
  if (line.data.result_code && line.data.result_code.length > 3) {
    line.errors.push(t('result_import.result_code_too_long'))
  } else if (line.data.result_code) {
    payload.result_code = line.data.result_code
  }

  for (const [key, target] of [
    ['position', 'position'],
    ['position_pre', 'position_pre'],
  ] as const) {
    const value = line.data[key]
    if (!value) continue
    const number = Number(value)
    if (!Number.isSafeInteger(number)) {
      line.errors.push(
        t(
          key === 'position'
            ? 'result_import.invalid_position'
            : 'result_import.invalid_position_pre',
        ),
      )
    } else {
      payload[target] = number
    }
  }

  if (line.data.elimination_category) {
    const eliminationCategory = categories.value.filter(
      (item) => item.abbreviation === line.data.elimination_category,
    )
    if (eliminationCategory.length === 1) payload.elimination_category = eliminationCategory[0]!.id
    else line.errors.push(t('result_import.elimination_category_invalid'))
  }
  if (line.data.info) {
    if (line.data.info.length > 100) line.errors.push(t('result_import.info_too_long'))
    else payload.info = line.data.info
  }
  if (!line.data.organization) {
    line.errors.push(t('result_import.organization_missing'))
  } else {
    const organization = findOrganization(line.data.organization)
    if (organization.length !== 1) {
      line.errors.push(t('result_import.organization_invalid'))
    } else {
      payload.organization = organization[0]!.id
      if (
        !team &&
        line.athlete &&
        organization[0]!.id !== line.athlete.organization &&
        !line.athlete.additional_organizations?.includes(organization[0]!.id)
      ) {
        line.warnings.push(t('result_import.organization_mismatch'))
      }
    }
  }
  parsePartialResults(line, payload, team)
  if (line.errors.length) return null
  return payload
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

async function importFile() {
  if ((!file.value && !props.sourceRows) || importing.value || !canImport.value) return
  const request = generation
  fileError.value = null
  finished.value = false
  processed.value = 0
  importing.value = true
  try {
    let rows = props.sourceRows
    if (!rows && file.value) {
      const filename = file.value.name.toLowerCase()
      const validFile =
        fileType.value === 'sius'
          ? filename.endsWith('.csv')
          : ['.csv', '.xls', '.xlsx', '.ods'].some((extension) => filename.endsWith(extension))
      if (!validFile) {
        fileError.value =
          fileType.value === 'sius'
            ? 'result_import.invalid_sius_file'
            : 'result_import.invalid_file'
        return
      }
      rows =
        fileType.value === 'sius'
          ? await readSiusFile(file.value)
          : await readSpreadsheetFile(
              file.value,
              resultTypes.value.map((type) => type.abbreviation),
            )
    }
    if (request !== generation || !canImport.value) return
    if (!rows?.length) {
      fileError.value = 'result_import.no_rows'
      return
    }
    importedRows.value = rows.map((data) => ({
      data: { ...data },
      status: 'result_import.pending',
      errors: [],
      warnings: [],
    }))
    for (const row of importedRows.value) {
      if (request !== generation || !canImport.value) return
      await processLine(row, request)
      if (request !== generation || !canImport.value) return
      processed.value++
    }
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
