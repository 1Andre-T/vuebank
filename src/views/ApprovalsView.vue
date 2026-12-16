<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import {
  approvePendingTransfer,
  getPendingTransfers,
  rejectPendingTransfer,
} from '@/services/transfers'
import { formatDateTime, formatMoney, maskAccountNumber } from '@/utils/money'
import type { BankTransfer } from '@/types/bank'

const authStore = useAuthStore()

const pendingList = ref<BankTransfer[]>([])
const loading = ref(false)
const processingId = ref<string | null>(null)
const feedback = ref('')
const errorMessage = ref('')
const rejectionReasons = ref<Record<string, string>>({})

async function loadPending() {
  loading.value = true
  errorMessage.value = ''
  try {
    pendingList.value = await getPendingTransfers()
  } catch {
    errorMessage.value = 'No se pudieron cargar las transferencias pendientes.'
  } finally {
    loading.value = false
  }
}

async function handleApprove(transfer: BankTransfer) {
  if (!authStore.user) return
  processingId.value = transfer.id
  feedback.value = ''
  errorMessage.value = ''
  try {
    await approvePendingTransfer(transfer, authStore.user.email)
    feedback.value = `Transferencia de ${formatMoney(transfer.amountCents, transfer.currency)} aprobada y ejecutada.`
    await loadPending()
  } catch (err: unknown) {
    errorMessage.value =
      err instanceof Error ? err.message : 'No se pudo aprobar la transferencia.'
  } finally {
    processingId.value = null
  }
}

async function handleReject(transfer: BankTransfer) {
  if (!authStore.user) return
  processingId.value = transfer.id
  feedback.value = ''
  errorMessage.value = ''
  try {
    const reason = rejectionReasons.value[transfer.id] ?? ''
    await rejectPendingTransfer(transfer.id, authStore.user.email, reason)
    feedback.value = 'La transferencia fue rechazada.'
    await loadPending()
  } catch (err: unknown) {
    errorMessage.value =
      err instanceof Error ? err.message : 'No se pudo rechazar la transferencia.'
  } finally {
    processingId.value = null
  }
}

onMounted(loadPending)
</script>

<template>
  <div class="space-y-6">
    <div class="bg-white rounded-xl border border-slate-200 p-6 flex items-center justify-between">
      <div>
        <h1 class="text-xl font-bold text-slate-900">Bandeja de Aprobaciones</h1>
        <p class="text-sm text-slate-500 mt-1">
          Revisión de operaciones que superan S/ 5,000.00 o US$ 1,500.00.
        </p>
      </div>
      <button
        type="button"
        class="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        @click="loadPending"
      >
        Actualizar lista
      </button>
    </div>

    <div
      v-if="feedback"
      class="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800"
    >
      {{ feedback }}
    </div>

    <div
      v-if="errorMessage"
      class="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700"
    >
      {{ errorMessage }}
    </div>

    <div v-if="loading" class="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
      Cargando operaciones pendientes...
    </div>

    <div
      v-else-if="pendingList.length === 0"
      class="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500"
    >
      No hay transferencias pendientes de aprobación en este momento.
    </div>

    <div v-else class="space-y-4">
      <div
        v-for="item in pendingList"
        :key="item.id"
        class="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
      >
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <span class="px-2 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-800">
              PENDIENTE DE REVISIÓN
            </span>
            <h2 class="text-base font-bold text-slate-900 mt-1.5">
              {{ item.fromOwnerEmail }} → {{ item.toOwnerName }}
            </h2>
            <p class="text-xs text-slate-500">
              Origen: {{ maskAccountNumber(item.fromAccountNumber) }} · Destino:
              {{ item.toAccountNumber }} · {{ formatDateTime(item.createdAt) }}
            </p>
          </div>

          <div class="text-left sm:text-right">
            <p class="text-xl font-bold text-slate-900">
              {{ formatMoney(item.amountCents, item.currency) }}
            </p>
            <p class="text-xs text-slate-500">Concepto: {{ item.concept }}</p>
          </div>
        </div>

        <div class="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <input
            v-model="rejectionReasons[item.id]"
            type="text"
            placeholder="Motivo de rechazo (opcional)"
            class="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800"
          />

          <div class="flex items-center gap-2">
            <button
              type="button"
              :disabled="processingId === item.id"
              class="px-4 py-2 rounded-lg border border-red-300 text-red-700 hover:bg-red-50 disabled:opacity-50 text-xs font-semibold cursor-pointer"
              @click="handleReject(item)"
            >
              Rechazar
            </button>
            <button
              type="button"
              :disabled="processingId === item.id"
              class="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              @click="handleApprove(item)"
            >
              {{ processingId === item.id ? 'Procesando...' : 'Aprobar y ejecutar' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>