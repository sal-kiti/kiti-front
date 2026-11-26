import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { Cookies } from 'quasar'

import { getCurrentUser } from '@/services/kiti/users'

import type { components } from '@/services/kiti/schema'

export type UserInfo = components['schemas']['CurrentUser']

export const useAppStore = defineStore('app', () => {
  const user = ref<UserInfo>({
    is_authenticated: false,
    is_staff: false,
    is_superuser: false,
    first_name: '',
    last_name: '',
    email: '',
    area_manager: [],
    sport_manager: [],
  })

  const editMode = ref(Cookies.get('editMode') === 'true')

  watch(editMode, (v) => {
    Cookies.set('editMode', String(v), { path: '/', expires: 365 })
  })

  const isAuthenticated = computed(() => user.value.is_authenticated)
  const isStaff = computed(() => user.value.is_staff)

  function setUserInfo(info: UserInfo) {
    user.value = info
  }

  async function loadUserInfo() {
    try {
      const data = await getCurrentUser()
      setUserInfo(data)
    } catch {
      setUserInfo({
        is_authenticated: false,
        is_staff: false,
        is_superuser: false,
        first_name: '',
        last_name: '',
        email: '',
        area_manager: [],
        sport_manager: [],
      })
    }
  }

  return {
    user,
    editMode,
    isAuthenticated,
    isStaff,
    setUserInfo,
    loadUserInfo,
  }
})
