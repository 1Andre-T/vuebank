<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { useBankStore } from '@/stores/bank'
import { seedUserBankingData } from '@/services/seed'
import { formatDateTime, formatMoney, maskAccountNumber } from '@/utils/money'
import ExchangeRateCard from '@/components/ExchangeRateCard.vue'

const authStore = useAuthStore()
const bankStore = useBankStore()

const seeding = ref(false)
const seedMessage = ref('')

// Filtros de movimientos
const selectedAccountId = ref<string>('all')
const selectedType = ref<'all' | 'credit' | 'debit'>('all')
const selectedDays = ref<7 | 30 | 90>(90)

// Paginación
const currentPage = ref(1)
const pageSize = 8

watch([selectedAccountId, selectedType, selectedDays], () => {
  currentPage.value = 1
})

const filteredTransactions = computed(() => {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - selectedDays.value)

  return bankStore.transactions.filter((tx) => {
    if (selectedAccountId.value !== 'all' && tx.accountId !== selectedAccountId.value) {
      return false
    }
    if (selectedType.value !== 'all' && tx.type !== selectedType.value) {
      return false
    }
    if (new Date(tx.createdAt) < cutoff) {
      return false
    }
    return true
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredTransactions.value.length / pageSize)))

const paginatedTransactions = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return filteredTransactions.value.slice(start, start + pageSize)
})

async function handleSeedData() {
  if (!authStore.user) return
  seeding.value = true
  seedMessage.value = ''
  try {
    const created = await seedUserBankingData(authStore.user)
    await bankStore.loadDashboardData(authStore.user.uid)
    seedMessage.value = created
      ? 'Se cargaron 2 cuentas y 30 movimientos de prueba en Firestore.'
      : 'Tus cuentas ya estaban inicializadas en Firestore.'
  } finally {
    seeding.value = false
  }
}

onMounted(async () => {
  if (authStore.user) {
    await bankStore.loadDashboardData(authStore.user.uid)
  }
})
</script>

<template>
  <div class="space-y-6">
    <!-- Cabecera -->
    <div class="bg-white rounded-xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h1 class="text-xl font-bold text-slate-900">Posición Consolidada</h1>
        <p class="text-sm text-slate-500 mt-0.5">
          Bienvenido, <span class="font-medium text-slate-700">{{ authStore.user?.email }}</span>
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          @click="bankStore.toggleBalances"
        >
          {{ bankStore.hideBalances ? 'Mostrar saldos' : 'Ocultar saldos' }}
        </button>

        <button
          v-if="authStore.user?.role === 'client' && bankStore.accounts.length === 0 && !bankStore.loading"
          type="button"
          :disabled="seeding"
          class="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          @click="handleSeedData"
        >
          {{ seeding ? 'Cargando datos...' : 'Cargar cuentas y movimientos de prueba' }}
        </button>
      </div>
    </div>

    <div
      v-if="seedMessage"
      class="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800"
    >
      {{ seedMessage }}
    </div>

    <div
      v-if="bankStore.error"
      class="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700"
    >
      {{ bankStore.error }}
    </div>

    <!-- Estado de carga -->
    <div v-if="bankStore.loading" class="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
      Cargando información financiera...
    </div>

    <!-- Mensaje para roles operativos (analyst / admin) -->
    <div
      v-else-if="authStore.user?.role !== 'client'"
      class="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-600"
    >
      Has ingresado con perfil operativo (<span class="font-semibold uppercase">{{ authStore.user?.role }}</span>).
      Inicia sesión como <span class="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">cliente1@vuebank.pe</span>
      para visualizar cuentas personales y movimientos.
    </div>

    <!-- Tarjetas de Cuentas -->
    <template v-else-if="bankStore.accounts.length > 0">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          v-for="acc in bankStore.accounts"
          :key="acc.id"
          type="button"
          class="text-left bg-white rounded-xl border p-6 transition shadow-xs cursor-pointer"
          :class="selectedAccountId === acc.id ? 'border-emerald-600 ring-2 ring-emerald-600/20' : 'border-slate-200 hover:border-slate-300'"
          @click="selectedAccountId = selectedAccountId === acc.id ? 'all' : acc.id"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {{ acc.alias }}
            </span>
            <span
              class="px-2 py-0.5 text-xs font-bold rounded"
              :class="acc.currency === 'USD' ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800'"
            >
              {{ acc.currency }}
            </span>
          </div>

          <p class="text-2xl font-bold text-slate-900 mt-3">
            {{ bankStore.hideBalances ? '••••••••' : formatMoney(acc.balanceCents, acc.currency) }}
          </p>

          <div class="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Cuenta: <strong class="text-slate-700">{{ maskAccountNumber(acc.accountNumber) }}</strong></span>
            <span>Límite diario: {{ formatMoney(acc.dailyLimitCents, acc.currency) }}</span>
          </div>
        </button>
      </div>

      <ExchangeRateCard />

      <!-- Sección de Movimientos -->
      <div class="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div class="p-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 class="text-lg font-bold text-slate-900">Historial de Movimientos</h2>
            <p class="text-xs text-slate-500">
              Mostrando {{ filteredTransactions.length }} operaciones encontradas
            </p>
          </div>

          <!-- Filtros -->
          <div class="flex flex-wrap items-center gap-3">
            <select
              v-model="selectedAccountId"
              class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 bg-white"
            >
              <option value="all">Todas las cuentas</option>
              <option v-for="acc in bankStore.accounts" :key="acc.id" :value="acc.id">
                {{ acc.alias }} ({{ maskAccountNumber(acc.accountNumber) }})
              </option>
            </select>

            <select
              v-model="selectedType"
              class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 bg-white"
            >
              <option value="all">Todos los tipos</option>
              <option value="credit">Abonos (Ingresos)</option>
              <option value="debit">Cargos (Egresos)</option>
            </select>

            <select
              v-model="selectedDays"
              class="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 bg-white"
            >
              <option :value="7">Últimos 7 días</option>
              <option :value="30">Últimos 30 días</option>
              <option :value="90">Últimos 90 días</option>
            </select>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th class="py-3 px-6">Fecha</th>
                <th class="py-3 px-6">Descripción</th>
                <th class="py-3 px-6">Referencia</th>
                <th class="py-3 px-6">Tipo</th>
                <th class="py-3 px-6 text-right">Monto</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-sm">
              <tr v-if="paginatedTransactions.length === 0">
                <td colspan="5" class="py-8 px-6 text-center text-slate-500 text-xs">
                  No hay movimientos que coincidan con los filtros seleccionados.
                </td>
              </tr>
              <tr
                v-for="tx in paginatedTransactions"
                :key="tx.id"
                class="hover:bg-slate-50/80 transition"
              >
                <td class="py-3.5 px-6 text-xs text-slate-500 whitespace-nowrap">
                  {{ formatDateTime(tx.createdAt) }}
                </td>
                <td class="py-3.5 px-6 font-medium text-slate-800">
                  {{ tx.description }}
                </td>
                <td class="py-3.5 px-6 text-xs font-mono text-slate-500">
                  {{ tx.reference }}
                </td>
                <td class="py-3.5 px-6">
                  <span
                    class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
                    :class="tx.type === 'credit' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'"
                  >
                    {{ tx.type === 'credit' ? 'Abono' : 'Cargo' }}
                  </span>
                </td>
                <td
                  class="py-3.5 px-6 text-right font-semibold whitespace-nowrap"
                  :class="tx.type === 'credit' ? 'text-emerald-600' : 'text-slate-900'"
                >
                  {{
                    bankStore.hideBalances
                      ? '••••••'
                      : `${tx.type === 'credit' ? '+' : '-'} ${formatMoney(tx.amountCents, tx.currency)}`
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Paginación -->
        <div class="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span>Página {{ currentPage }} de {{ totalPages }}</span>
          <div class="flex gap-2">
            <button
              type="button"
              :disabled="currentPage <= 1"
              class="px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              @click="currentPage -= 1"
            >
              Anterior
            </button>
            <button
              type="button"
              :disabled="currentPage >= totalPages"
              class="px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              @click="currentPage += 1"
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>