<template>
  <main v-if="organizationProfileResolution.status === 'invalid'" class="q-pa-md" role="alert">
    <h1>{{ $t('organization_profile_error.title') }}</h1>
    <p>
      {{
        $t('organization_profile_error.message', {
          profile: organizationProfileResolution.requestedId,
        })
      }}
    </p>
  </main>
  <router-view v-else />
</template>

<script setup lang="ts">
import { organizationProfileResolution } from '@/organization/profile'
</script>
