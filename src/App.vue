<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, RouterView, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useInactivity } from '@/composables/useInactivity'

const authStore = useAuthStore()
const router = useRouter()

const isAuthenticated = computed(() => authStore.isAuthenticated)

async function handleManualLogout() {
  await authStore.logout()
  await router.push('/login')
}

async function handleInactivityTimeout() {
  await authStore.logout()
  await router.push({ name: 'login', query: { reason: 'inactivity' } })
}

const { showWarning, secondsLeft, staySignedIn } = useInactivity(
  isAuthenticated,
  handleInactivityTimeout,
)
</script>

<template>
  <div class="min-h-screen bg-slate-100 text-slate-900">
    <header
      v-if="authStore.isAuthenticated"
      class="bg-slate-900 text-white border-b border-slate-800"
    >
      <div class="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <div class="flex items-center gap-6">
          <RouterLink to="/dashboard" class="text-lg font-bold tracking-tight text-emerald-400">
            VueBank
          </RouterLink>
          <nav class="flex items-center gap-4 text-sm">
            <RouterLink
              to="/dashboard"
              class="text-slate-300 hover:text-white transition"
              active-class="text-white font-semibold"
            >
              Resumen
            </RouterLink>
            <RouterLink
              v-if="authStore.user?.role === 'client'"
              to="/transfer"
              class="text-slate-300 hover:text-white transition"
               active-class="text-white font-semibold"
            >
              Transferir
            </RouterLink>
            <RouterLink
              v-if="authStore.isAnalyst"
              to="/approvals"
              class="text-slate-300 hover:text-white transition"
              active-class="text-white font-semibold"
            >
              Aprobaciones
            </RouterLink>
          </nav>
        </div>

        <div class="flex items-center gap-4">
          <div class="text-right hidden sm:block">
            <p class="text-xs text-slate-300">{{ authStore.user?.email }}</p>
            <span class="text-[11px] uppercase font-semibold text-emerald-400">
              {{ authStore.user?.role }}
            </span>
          </div>
          <button
            type="button"
            class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium cursor-pointer"
            @click="handleManualLogout"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    </header>

    <main :class="authStore.isAuthenticated ? 'max-w-6xl mx-auto px-4 py-8' : ''">
      <RouterView />
    </main>

    <div
      v-if="showWarning"
      class="fixed inset-0 bg-slate-950/60 flex items-center justify-center p-4 z-50"
    >
      <div class="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
        <h2 class="text-lg font-bold text-slate-900">¿Sigues ahí?</h2>
        <p class="text-sm text-slate-600">
          Por tu seguridad, tu sesión se cerrará en
          <span class="font-bold text-red-600">{{ secondsLeft }} segundos</span> por inactividad.
        </p>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="px-4 py-2 rounded-lg text-sm text-slate-600 hover:bg-slate-100 cursor-pointer"
            @click="handleManualLogout"
          >
            Salir ahora
          </button>
          <button
            type="button"
            class="px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
            @click="staySignedIn"
          >
            Seguir conectado
          </button>
        </div>
      </div>
    </div>
  </div>
</template>