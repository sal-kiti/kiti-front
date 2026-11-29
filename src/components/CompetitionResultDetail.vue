<template>
  <q-dialog :model-value="!!result" @update:model-value="!$event && emit('close')">
    <q-card v-if="result" class="result-detail" role="dialog" aria-labelledby="result-detail-title">
      <q-card-section>
        <h2 id="result-detail-title" class="text-h6 q-my-none">
          {{ resultTitle(result, $t('results.team')) }}
        </h2>
      </q-card-section>
      <q-card-section class="q-pt-none">
        <table v-for="section in tables" :key="section.title">
          <caption>
            {{
              section.title
            }}
          </caption>
          <tbody>
            <tr v-for="row in section.rows" :key="row.label">
              <th scope="row">{{ row.label }}</th>
              <td>
                <template v-if="Array.isArray(row.value)">
                  <div v-for="member in row.value" :key="member">{{ member }}</div>
                </template>
                <template v-else>{{ row.value }}</template>
              </td>
            </tr>
          </tbody>
        </table>
      </q-card-section>
      <q-card-actions align="right">
        <q-btn flat color="primary" :label="$t('results.close')" @click="emit('close')" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CompetitionResult } from '@/services/kiti/results'
import type { components } from '@/services/kiti/schema'
import { formatRecords, formatResult, partialValue, resultTitle } from '@/utils/results'

type Layout = components['schemas']['CompetitionLayout']
const props = defineProps<{
  result: CompetitionResult | null
  sections: { label: string; rows: Layout[] }[]
}>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

function sectionTitle(label: string) {
  const lower = label.toLowerCase()
  if (lower.includes('fin')) return t('results.final')
  if (lower.includes('pre')) return t('results.preliminary')
  return label
}

const tables = computed(() => {
  const result = props.result
  if (!result) return []
  const info = [
    result.info,
    formatRecords(result),
    result.approved ? '' : `(${t('results.unconfirmed')})`,
  ]
    .filter(Boolean)
    .join(' ')
  const athlete = result.team
    ? [
        {
          label: t('results.team'),
          value: result.team_members.map((member) => `${member.first_name} ${member.last_name}`),
        },
      ]
    : [
        { label: t('results.first_name'), value: result.first_name },
        { label: t('results.last_name'), value: result.last_name },
      ]
  return [
    {
      title: t('results.athlete'),
      rows: [...athlete, { label: t('results.club'), value: result.organization ?? '' }],
    },
    {
      title: t('results.details'),
      rows: [
        { label: t('results.category'), value: result.category ?? '' },
        { label: t('results.position'), value: result.position ?? '' },
        { label: t('results.result'), value: formatResult(result) },
        { label: t('results.info'), value: info },
      ],
    },
    ...props.sections
      .map((section) => ({
        title: sectionTitle(section.label),
        rows: section.rows.map((field) => ({
          label: field.label,
          value: field.name === 'result' ? formatResult(result) : partialValue(result, field.name),
        })),
      }))
      .filter((section) => section.rows.some((row) => row.value !== '')),
  ]
})
</script>

<style scoped>
.result-detail {
  min-width: min(30rem, 90vw);
}
table {
  border-collapse: collapse;
  width: 100%;
  margin-bottom: 1rem;
}
caption {
  font-weight: bold;
  text-align: left;
}
th,
td {
  padding: 0.25rem 0.5rem;
  border-bottom: 1px solid currentColor;
  text-align: left;
}
td {
  text-align: right;
}
</style>
