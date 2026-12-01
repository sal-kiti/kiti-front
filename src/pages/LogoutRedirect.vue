<template>
  <span aria-hidden="true" class="hidden"></span>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { defaultNextPath, normalizeBase } from '@/utils/url'

const route = useRoute()

onMounted(() => {
  const nextPath = typeof route.query.next === 'string' ? route.query.next : defaultNextPath()
  const url = new URL(normalizeBase(import.meta.env.VITE_APP_LOGOUT_PATH))
  url.searchParams.set('next', nextPath)
  window.location.replace(url.toString())
})
</script>
