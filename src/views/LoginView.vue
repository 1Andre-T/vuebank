<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const route = useRoute()
const router = useRouter()

const email = ref('')
const password = ref('')
const loading = ref(false)
const errorMessage = ref('')

const demoAccounts = [
  { label: 'Cliente 1', email: 'cliente1@vuebank.pe' },
  { label: 'Cliente 2', email: 'cliente2@vuebank.pe' },
  { label: 'Analista', email: 'analista@vuebank.pe' },
  { label: 'Admin', email: 'admin@vuebank.pe' },
]

function mapFirebaseError(code?: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Correo o contraseña incorrectos.'
    case 'auth/too-many-requests':
      return 'Demasiados intentos fallidos. Espera unos minutos e inténtalo de nuevo.'
    case 'auth/invalid-email':
      return 'El formato del correo electrónico no es válido.'
    default:
      return 'No se pudo iniciar sesión. Verifica tus credenciales.'
  }
}

async function handleSubmit() {
  errorMessage.value = ''
  loading.value = true
  try {
    await authStore.login(email.value.trim(), password.value)
    const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
      ? route.query.redirect
      : '/dashboard'
    await router.push(redirect)
  } catch (err: unknown) {
    const firebaseErr = err as { code?: string }
    errorMessage.value = mapFirebaseError(firebaseErr.code)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-slate-950 flex items-center justify-center p-4">
    <div class="w-full max-w-md bg-white rounded-2xl shadow-xl p-8">
      <div class="mb-6">
        <span class="inline-block px-2.5 py-1 text-xs font-semibold bg-emerald-100 text-emerald-800 rounded-md">
          Banca por Internet
        </span>
        <h1 class="text-2xl font-bold text-slate-900 mt-2">VueBank</h1>
        <p class="text-sm text-slate-500">Ingresa con tus credenciales para continuar</p>
      </div>

      <div
        v-if="route.query.reason === 'inactivity'"
        class="mb-4 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800"
      >
        Tu sesión se cerró automáticamente tras 5 minutos de inactividad por seguridad.
      </div>

      <div
        v-if="errorMessage"
        class="mb-4 rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700"
      >
        {{ errorMessage }}
      </div>

      <form class="space-y-4" @submit.prevent="handleSubmit">
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">Correo electrónico</label>
          <input
            v-model="email"
            type="email"
            required
            placeholder="cliente1@vuebank.pe"
            class="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">Contraseña</label>
          <input
            v-model="password"
            type="password"
            required
            placeholder="••••••••"
            class="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        <button
          type="submit"
          :disabled="loading"
          class="w-full rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold py-2.5 text-sm transition cursor-pointer"
        >
          {{ loading ? 'Verificando...' : 'Ingresar a VueBank' }}
        </button>
      </form>

      <div class="mt-6 pt-5 border-t border-slate-200">
        <p class="text-xs text-slate-500 mb-2">Autocompletar correo de prueba:</p>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="acc in demoAccounts"
            :key="acc.email"
            type="button"
            class="text-xs px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            @click="email = acc.email"
          >
            {{ acc.label }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>