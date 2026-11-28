import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { Cookies } from 'quasar'

import { getCurrentUser, type CurrentUser } from '@/services/kiti/users'

export type UserInfo = CurrentUser

function anonymousUser(): UserInfo {
  return {
    is_authenticated: false,
    is_staff: false,
    is_superuser: false,
    first_name: '',
    last_name: '',
    email: '',
    area_manager: [],
    sport_manager: [],
  }
}

export const useAppStore = defineStore('app', () => {
  const user = ref<UserInfo>(anonymousUser())

  const editMode = ref(Cookies.get('editMode') === 'true')
  const userStatus = ref<'loading' | 'ready' | 'error'>('loading')
  let latestUserRequest = 0

  watch(editMode, (v) => {
    Cookies.set('editMode', String(v), { path: '/', expires: 365 })
  })

  const isAuthenticated = computed(() => user.value.is_authenticated)
  const isStaff = computed(() => user.value.is_staff)

  function setUserInfo(info: UserInfo) {
    user.value = info
  }

  /** Resets to an anonymous user on failure and records the error in userStatus. */
  async function loadUserInfo(preserveReady = false) {
    const request = ++latestUserRequest
    if (!preserveReady || userStatus.value !== 'ready') userStatus.value = 'loading'
    try {
      const data = await getCurrentUser()
      if (request !== latestUserRequest) return
      setUserInfo(data)
      userStatus.value = 'ready'
    } catch (error) {
      if (request !== latestUserRequest) return
      setUserInfo(anonymousUser())
      userStatus.value = 'error'
      console.error('Failed to load current user:', error)
    }
  }

  return {
    user,
    userStatus,
    editMode,
    isAuthenticated,
    isStaff,
    setUserInfo,
    loadUserInfo,
  }
})
