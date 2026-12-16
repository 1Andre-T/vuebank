import { onUnmounted, ref, watch, type Ref } from 'vue'

const WARNING_MS = 4 * 60 * 1000 // 4 minutos
const LOGOUT_MS = 5 * 60 * 1000 // 5 minutos

export function useInactivity(isActive: Ref<boolean>, onTimeout: () => Promise<void> | void) {
  const showWarning = ref(false)
  const secondsLeft = ref(60)

  let warningTimer: ReturnType<typeof setTimeout> | null = null
  let logoutTimer: ReturnType<typeof setTimeout> | null = null
  let countdownInterval: ReturnType<typeof setInterval> | null = null

  const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart']

  function clearTimers() {
    if (warningTimer) clearTimeout(warningTimer)
    if (logoutTimer) clearTimeout(logoutTimer)
    if (countdownInterval) clearInterval(countdownInterval)
    warningTimer = null
    logoutTimer = null
    countdownInterval = null
  }

  function resetTimers() {
    clearTimers()
    showWarning.value = false
    secondsLeft.value = 60

    if (!isActive.value) return

    warningTimer = setTimeout(() => {
      showWarning.value = true
      secondsLeft.value = 60
      countdownInterval = setInterval(() => {
        if (secondsLeft.value > 0) secondsLeft.value -= 1
      }, 1000)
    }, WARNING_MS)

    logoutTimer = setTimeout(async () => {
      clearTimers()
      showWarning.value = false
      await onTimeout()
    }, LOGOUT_MS)
  }

  function handleActivity() {
    if (!showWarning.value && isActive.value) {
      resetTimers()
    }
  }

  function staySignedIn() {
    resetTimers()
  }

  watch(
    isActive,
    (active) => {
      if (active) {
        events.forEach((ev) => window.addEventListener(ev, handleActivity, { passive: true }))
        resetTimers()
      } else {
        events.forEach((ev) => window.removeEventListener(ev, handleActivity))
        clearTimers()
        showWarning.value = false
      }
    },
    { immediate: true },
  )

  onUnmounted(() => {
    events.forEach((ev) => window.removeEventListener(ev, handleActivity))
    clearTimers()
  })

  return {
    showWarning,
    secondsLeft,
    staySignedIn,
  }
}