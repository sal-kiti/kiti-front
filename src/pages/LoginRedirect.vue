<template>
  <span aria-hidden="true" class="hidden"></span>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { normalizeBase } from 'src/utils/url'

const route = useRoute()

onMounted(() => {
  const nextPath = typeof route.query.next === 'string' ? route.query.next : '/'
  const url = new URL(normalizeBase(import.meta.env.VITE_APP_LOGIN_PATH as string))
  url.searchParams.set('next', nextPath)
  window.location.replace(url.toString())
})
</script>
