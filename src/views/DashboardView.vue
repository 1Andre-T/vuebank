<script setup lang="ts">
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
</script>

<template>
  <div class="space-y-6">
    <div class="bg-white rounded-xl border border-slate-200 p-6">
      <h1 class="text-xl font-bold text-slate-900">Resumen de Cuentas</h1>
      <p class="text-sm text-slate-600 mt-1">
        Sesión activa: <span class="font-medium">{{ authStore.user?.email }}</span>
        · Rol: <span class="font-semibold uppercase text-emerald-700">{{ authStore.user?.role }}</span>
      </p>
    </div>
  </div>
</template>