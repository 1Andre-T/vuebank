<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useExchangeStore } from '@/stores/exchange'

const exchangeStore = useExchangeStore()

const usdAmount = ref<number>(100)
const direction = ref<'USD_TO_PEN' | 'PEN_TO_USD'>('USD_TO_PEN')

const convertedResult = computed(() => {
  if (!exchangeStore.buyRate || !exchangeStore.sellRate || !usdAmount.value || usdAmount.value <= 0) {
    return '0.00'
  }
  if (direction.value === 'USD_TO_PEN') {
    return (usdAmount.value * exchangeStore.buyRate).toFixed(2)
  }
  return (usdAmount.value / exchangeStore.sellRate).toFixed(2)
})

onMounted(() => {
  exchangeStore.loadRate()
})
</script>

<template>
  <div class="bg-white rounded-xl border border-slate-200 p-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100">
      <div>
        <h2 class="text-base font-bold text-slate-900">Tipo de Cambio Referencial (USD / PEN)</h2>
        <p class="text-xs text-slate-500">
          Fuente: ExchangeRate-API · Caché activo de 15 min
        </p>
      </div>
      <button
        type="button"
        :disabled="exchangeStore.loading"
        class="self-start sm:self-auto px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        @click="exchangeStore.loadRate(true)"
      >
        {{ exchangeStore.loading ? 'Actualizando...' : 'Actualizar tasa' }}
      </button>
    </div>

    <div v-if="exchangeStore.error && !exchangeStore.penRate" class="mt-4 text-xs text-red-600">
      {{ exchangeStore.error }}
    </div>

    <div v-else class="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
      <div class="flex gap-4">
        <div class="flex-1 rounded-lg bg-slate-50 border border-slate-200 p-3">
          <span class="text-[11px] uppercase font-semibold text-slate-500">Compra</span>
          <p class="text-lg font-bold text-slate-900 mt-0.5">
            S/ {{ exchangeStore.buyRate?.toFixed(3) ?? '---' }}
          </p>
        </div>
        <div class="flex-1 rounded-lg bg-slate-50 border border-slate-200 p-3">
          <span class="text-[11px] uppercase font-semibold text-slate-500">Venta</span>
          <p class="text-lg font-bold text-emerald-700 mt-0.5">
            S/ {{ exchangeStore.sellRate?.toFixed(3) ?? '---' }}
          </p>
        </div>
      </div>

      <div class="md:col-span-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <select
          v-model="direction"
          class="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 bg-white"
        >
          <option value="USD_TO_PEN">Tengo Dólares (USD) → Soles</option>
          <option value="PEN_TO_USD">Tengo Soles (PEN) → Dólares</option>
        </select>

        <input
          v-model.number="usdAmount"
          type="number"
          min="0"
          step="1"
          class="w-full sm:w-32 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
        />

        <div class="flex-1 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-sm font-bold text-emerald-900">
          Recibes:
          {{ direction === 'USD_TO_PEN' ? `S/ ${convertedResult}` : `US$ ${convertedResult}` }}
        </div>
      </div>
    </div>
  </div>
</template>