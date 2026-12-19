<template>
  <q-layout view="hHh lpr fFf">
    <a class="skip-link" href="#main-content" @click.prevent="focusMainContent">{{
      $t('skip_to_content')
    }}</a>
    <!-- In dark mode the shadow shows as a blurred edge instead of a separation. -->
    <q-header :elevated="!$q.dark.isActive">
      <q-toolbar>
        <a
          v-if="branding.logo && branding.destination"
          class="header-logo"
          :href="branding.destination"
          :aria-label="$t(branding.nameKey)"
        >
          <img
            :src="branding.logo"
            height="64"
            :alt="$t(branding.logoAltTextKey)"
            class="logo-img"
          />
        </a>
        <span v-else-if="branding.logo" class="header-logo">
          <img
            :src="branding.logo"
            height="64"
            :alt="$t(branding.logoAltTextKey)"
            class="logo-img"
          />
        </span>
        <span v-else class="header-logo">{{ $t(branding.nameKey) }}</span>
        <q-toolbar-title>
          <router-link to="/" class="flex items-center no-decoration">{{
            $t('app_title')
          }}</router-link>
        </q-toolbar-title>

        <nav :aria-label="$t('main_navigation')" class="row items-center no-wrap">
          <q-btn-dropdown flat borderless :label="$t('menu')" class="lt-md">
            <q-list>
              <q-item v-for="item in menuItems" :key="item.label">
                <q-item-section>
                  <q-btn
                    v-close-popup
                    stretch
                    flat
                    :label="item.label"
                    :to="item.to"
                    :disable="!item.to"
                    :aria-label="
                      item.to ? item.label : `${item.label}: ${$t('home.not_available')}`
                    "
                  />
                </q-item-section>
              </q-item>
              <q-item class="lt-sm">
                <q-item-section>
                  <LanguageSwitcher />
                </q-item-section>
              </q-item>
              <q-item v-if="app.userStatus === 'ready'">
                <q-item-section>
                  <q-btn
                    v-if="!app.user.is_authenticated"
                    v-close-popup
                    stretch
                    flat
                    :label="$t('login')"
                    :to="loginRoute"
                  />
                  <q-btn v-else v-close-popup stretch flat :label="$t('logout')" to="/logout" />
                </q-item-section>
              </q-item>
            </q-list>
          </q-btn-dropdown>
          <q-btn
            v-for="item in menuItems"
            :key="item.label"
            flat
            stretch
            :label="item.label"
            :to="item.to"
            :disable="!item.to"
            :aria-label="item.to ? item.label : `${item.label}: ${$t('home.not_available')}`"
            class="gt-sm"
          />
        </nav>
        <q-space />
        <q-toggle
          v-model="isDark"
          :checked-icon="matDarkMode"
          color="yellow"
          :unchecked-icon="matLightMode"
          :aria-label="$t('dark_mode')"
        />
        <q-toggle
          v-if="app.userStatus === 'ready' && app.user.is_authenticated"
          v-model="app.editMode"
          :checked-icon="matEdit"
          color="green"
          :unchecked-icon="matEditOff"
          :aria-label="$t('edit_mode')"
        />
        <LanguageSwitcher custom-class="gt-xs" />
        <q-btn
          v-if="app.userStatus === 'ready' && !app.user.is_authenticated"
          stretch
          flat
          :label="$t('login')"
          :to="loginRoute"
          class="gt-sm"
        />
        <q-btn
          v-else-if="app.userStatus === 'ready'"
          stretch
          flat
          :label="$t('logout')"
          to="/logout"
          class="gt-sm"
        />
      </q-toolbar>
    </q-header>

    <q-page-container class="layout-container">
      <q-banner v-if="app.userStatus === 'error'" class="bg-negative text-white" role="alert">
        {{ $t('error_user_loading') }}
        <template #action>
          <q-btn flat :label="$t('retry')" @click="app.loadUserInfo()" />
        </template>
      </q-banner>
      <div id="main-content" tabindex="-1">
        <router-view />
      </div>
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { matDarkMode, matEdit, matEditOff, matLightMode } from '@quasar/extras/material-icons'
import { computed, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import LanguageSwitcher from '@/components/LanguageSwitcher.vue'
import { useQuasar, Cookies } from 'quasar'
import { useAppStore } from '@/stores/app'
import { getActiveOrganizationProfile } from '@/organization/active'
import { isSectionEnabled } from '@/organization/profile'
import { getFeatureLinks, isFeatureLinkVisible } from '@/features/registry'
const app = useAppStore()
const profile = getActiveOrganizationProfile()
const { branding } = profile

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const $q = useQuasar()

const loginRoute = computed(() => ({
  path: '/login',
  query: { next: router.resolve(route.fullPath).href },
}))

watchEffect(() => {
  const titleKey = route.meta.titleKey
  const title = typeof titleKey === 'string' ? t(titleKey, Number(route.meta.titleCount) || 1) : ''
  document.title = title ? `${title} | ${t('app_title')}` : t('app_title')
})

function focusMainContent() {
  document.getElementById('main-content')?.focus()
}

const darkPref = Cookies.get('dark')
if (darkPref !== void 0) {
  $q.dark.set(darkPref === 'true')
}

const isDark = computed({
  get: () => $q.dark.isActive,
  set: (val: boolean) => {
    $q.dark.set(val)
    Cookies.set('dark', String(val), { path: '/', expires: 365 })
  },
})

const menuItems = computed(() => [
  { label: t('event.title', 2), to: '/events' },
  { label: t('competition.title', 2), to: '/competitions' },
  { label: t('statistics'), to: '/statistics' },
  ...getFeatureLinks(profile, 'navigationLink')
    .filter((item) => isFeatureLinkVisible(item, app))
    .map((item) => ({ label: t(item.titleKey), to: `/${item.routeName}` })),
  ...(isSectionEnabled(profile, 'records') ? [{ label: t('record', 2), to: '/records' }] : []),
  { label: t('athlete', 2), to: '/athletes' },
  ...(app.userStatus === 'ready' && app.user.is_authenticated
    ? [{ label: t('info'), to: '/info' }]
    : []),
])
</script>

<style scoped lang="scss">
@media (max-width: 480px) {
  .q-toolbar__title {
    display: none;
  }
}

@media (max-width: 374px) {
  .header-logo {
    display: none;
  }
}
</style>
