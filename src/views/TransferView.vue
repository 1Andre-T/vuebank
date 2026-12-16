<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useForm } from 'vee-validate'
import { useAuthStore } from '@/stores/auth'
import { useBankStore } from '@/stores/bank'
import { transferValidationSchema } from '@/schemas/transferSchema'
import {
  findDirectoryAccount,
  getAccountDirectory,
  getUserTransfers,
  requiresAnalystApproval,
  submitTransfer,
} from '@/services/transfers'
import { formatDateTime, formatMoney, maskAccountNumber, toCents } from '@/utils/money'
import type { AccountDirectoryEntry, BankTransfer } from '@/types/bank'

const authStore = useAuthStore()
const bankStore = useBankStore()

const step = ref<1 | 2 | 3>(1)
const directory = ref<AccountDirectoryEntry[]>([])
const userTransfers = ref<BankTransfer[]>([])
const verifiedRecipient = ref<AccountDirectoryEntry | null>(null)
const completedTransfer = ref<BankTransfer | null>(null)

const checkingRecipient = ref(false)
const submitting = ref(false)
const serverError = ref('')

const { handleSubmit, errors, defineField, values, setFieldError, resetForm } = useForm({
  validationSchema: transferValidationSchema,
  initialValues: {
    fromAccountId: '',
    toAccountNumber: '',
    amount: undefined as unknown as number,
    concept: '',
  },
})

const [fromAccountId, fromAccountIdAttrs] = defineField('fromAccountId')
const [toAccountNumber, toAccountNumberAttrs] = defineField('toAccountNumber')
const [amount, amountAttrs] = defineField('amount')
const [concept, conceptAttrs] = defineField('concept')

const selectedOriginAccount = computed(() =>
  bankStore.accounts.find((acc) => acc.id === fromAccountId.value) ?? null,
)

const suggestedRecipients = computed(() => {
  if (!selectedOriginAccount.value) return directory.value
  return directory.value.filter(
    (entry) =>
      entry.accountNumber !== selectedOriginAccount.value?.accountNumber &&
      entry.currency === selectedOriginAccount.value?.currency,
  )
})

const amountCentsPreview = computed(() => {
  const num = Number(values.amount)
  return Number.isFinite(num) && num > 0 ? toCents(num) : 0
})

const willRequireApproval = computed(() => {
  if (!selectedOriginAccount.value || amountCentsPreview.value <= 0) return false
  return requiresAnalystApproval(amountCentsPreview.value, selectedOriginAccount.value.currency)
})

const goToConfirmation = handleSubmit(async (formValues) => {
  serverError.value = ''
  const origin = bankStore.accounts.find((a) => a.id === formValues.fromAccountId)
  if (!origin) {
    setFieldError('fromAccountId', 'Selecciona una cuenta válida')
    return
  }

  const cents = toCents(Number(formValues.amount))
  if (cents > origin.balanceCents) {
    setFieldError('amount', 'El monto supera tu saldo disponible')
    return
  }
  if (cents > origin.dailyLimitCents) {
    setFieldError('amount', 'El monto supera el límite diario de tu cuenta')
    return
  }
  if (formValues.toAccountNumber.trim() === origin.accountNumber) {
    setFieldError('toAccountNumber', 'No puedes transferir a la misma cuenta de origen')
    return
  }

  checkingRecipient.value = true
  try {
    const found = await findDirectoryAccount(formValues.toAccountNumber)
    if (!found) {
      setFieldError('toAccountNumber', 'Cuenta destino no encontrada en el directorio VueBank')
      return
    }
    if (found.currency !== origin.currency) {
      setFieldError(
        'toAccountNumber',
        `La cuenta destino es en ${found.currency}; elige una cuenta origen en ${found.currency}`,
      )
      return
    }

    verifiedRecipient.value = found
    step.value = 2
  } catch {
    serverError.value = 'No se pudo validar la cuenta destino en Firestore.'
  } finally {
    checkingRecipient.value = false
  }
})

async function confirmAndExecute() {
  if (!selectedOriginAccount.value || !verifiedRecipient.value || !authStore.user) return
  submitting.value = true
  serverError.value = ''

  try {
    const result = await submitTransfer({
      fromAccountId: selectedOriginAccount.value.id,
      toAccountNumber: verifiedRecipient.value.accountNumber,
      toOwnerName: verifiedRecipient.value.ownerName,
      amountCents: amountCentsPreview.value,
      currency: selectedOriginAccount.value.currency,
      concept: String(values.concept).trim(),
    })

    completedTransfer.value = result
    step.value = 3

    await Promise.all([
      bankStore.loadDashboardData(authStore.user.uid),
      loadHistory(),
    ])
  } catch (err: unknown) {
    serverError.value =
      err instanceof Error ? err.message : 'Ocurrió un error al procesar la transferencia.'
  } finally {
    submitting.value = false
  }
}

function startNewTransfer() {
  resetForm()
  if (bankStore.accounts.length > 0) {
    fromAccountId.value = bankStore.accounts[0]!.id
  }
  verifiedRecipient.value = null
  completedTransfer.value = null
  serverError.value = ''
  step.value = 1
}

async function loadHistory() {
  if (!authStore.user) return
  userTransfers.value = await getUserTransfers(authStore.user.uid)
}

onMounted(async () => {
  if (!authStore.user) return
  if (bankStore.accounts.length === 0) {
    await bankStore.loadDashboardData(authStore.user.uid)
  }
  if (bankStore.accounts.length > 0) {
    fromAccountId.value = bankStore.accounts[0]!.id
  }
  const [dir] = await Promise.all([getAccountDirectory(), loadHistory()])
  directory.value = dir
})
</script>

<template>
  <div class="space-y-6">
    <!-- Indicador de pasos -->
    <div class="bg-white rounded-xl border border-slate-200 p-6">
      <h1 class="text-xl font-bold text-slate-900">Transferencias</h1>
      <p class="text-sm text-slate-500 mt-1">
        Operaciones mayores a S/ 5,000.00 o US$ 1,500.00 pasan a validación de un analista.
      </p>

      <div class="grid grid-cols-3 gap-2 mt-5 text-xs font-semibold">
        <div
          class="py-2 px-3 rounded-lg text-center"
          :class="step === 1 ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'"
        >
          1. Datos de envío
        </div>
        <div
          class="py-2 px-3 rounded-lg text-center"
          :class="step === 2 ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'"
        >
          2. Confirmación
        </div>
        <div
          class="py-2 px-3 rounded-lg text-center"
          :class="step === 3 ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'"
        >
          3. Constancia
        </div>
      </div>
    </div>

    <div
      v-if="serverError"
      class="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700"
    >
      {{ serverError }}
    </div>

    <!-- PASO 1: Formulario -->
    <div v-if="step === 1" class="bg-white rounded-xl border border-slate-200 p-6">
      <div v-if="bankStore.accounts.length === 0" class="text-sm text-slate-600">
        Aún no tienes cuentas activas. Ve a <strong>Resumen</strong> y carga los datos de prueba primero.
      </div>

      <form v-else class="space-y-5" @submit.prevent="goToConfirmation">
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">Cuenta de origen</label>
          <select
            v-model="fromAccountId"
            v-bind="fromAccountIdAttrs"
            class="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 bg-white"
          >
            <option value="" disabled>Selecciona una cuenta</option>
            <option v-for="acc in bankStore.accounts" :key="acc.id" :value="acc.id">
              {{ acc.alias }} ({{ maskAccountNumber(acc.accountNumber) }}) — Disponible:
              {{ formatMoney(acc.balanceCents, acc.currency) }}
            </option>
          </select>
          <p v-if="errors.fromAccountId" class="text-xs text-red-600 mt-1">
            {{ errors.fromAccountId }}
          </p>
        </div>

        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">
            Número de cuenta destino
          </label>
          <input
            v-model="toAccountNumber"
            v-bind="toAccountNumberAttrs"
            type="text"
            placeholder="191-77340912-0-45"
            class="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
          />
          <p v-if="errors.toAccountNumber" class="text-xs text-red-600 mt-1">
            {{ errors.toAccountNumber }}
          </p>

          <!-- Accesos rápidos del directorio -->
          <div v-if="suggestedRecipients.length > 0" class="mt-2">
            <span class="text-xs text-slate-500 block mb-1.5">Cuentas registradas en directorio:</span>
            <div class="flex flex-wrap gap-2">
              <button
                v-for="item in suggestedRecipients"
                :key="item.accountNumber"
                type="button"
                class="text-xs px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                @click="toAccountNumber = item.accountNumber"
              >
                {{ item.ownerName }} · {{ item.accountNumber }} ({{ item.currency }})
              </button>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">
              Monto ({{ selectedOriginAccount?.currency ?? 'PEN' }})
            </label>
            <input
              v-model.number="amount"
              v-bind="amountAttrs"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              class="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
            />
            <p v-if="errors.amount" class="text-xs text-red-600 mt-1">{{ errors.amount }}</p>
          </div>

          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">Concepto</label>
            <input
              v-model="concept"
              v-bind="conceptAttrs"
              type="text"
              placeholder="Ej. Pago de servicios o alquiler"
              class="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900"
            />
            <p v-if="errors.concept" class="text-xs text-red-600 mt-1">{{ errors.concept }}</p>
          </div>
        </div>

        <div
          v-if="willRequireApproval"
          class="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800"
        >
          Aviso: Este monto supera el límite automático. La operación quedará en estado
          <strong>Pendiente</strong> hasta que un analista la apruebe.
        </div>

        <div class="flex justify-end">
          <button
            type="submit"
            :disabled="checkingRecipient"
            class="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
          >
            {{ checkingRecipient ? 'Verificando destinatario...' : 'Continuar' }}
          </button>
        </div>
      </form>
    </div>

    <!-- PASO 2: Confirmación -->
    <div
      v-else-if="step === 2 && selectedOriginAccount && verifiedRecipient"
      class="bg-white rounded-xl border border-slate-200 p-6 space-y-5"
    >
      <h2 class="text-lg font-bold text-slate-900">Confirma los datos de tu transferencia</h2>

      <dl class="divide-y divide-slate-100 text-sm">
        <div class="py-3 flex justify-between">
          <dt class="text-slate-500">Cuenta origen</dt>
          <dd class="font-medium text-slate-900">
            {{ selectedOriginAccount.alias }} ({{ maskAccountNumber(selectedOriginAccount.accountNumber) }})
          </dd>
        </div>
        <div class="py-3 flex justify-between">
          <dt class="text-slate-500">Destinatario verificado</dt>
          <dd class="font-semibold text-slate-900">{{ verifiedRecipient.ownerName }}</dd>
        </div>
        <div class="py-3 flex justify-between">
          <dt class="text-slate-500">Cuenta destino</dt>
          <dd class="font-mono text-slate-800">{{ verifiedRecipient.accountNumber }}</dd>
        </div>
        <div class="py-3 flex justify-between">
          <dt class="text-slate-500">Concepto</dt>
          <dd class="text-slate-900">{{ values.concept }}</dd>
        </div>
        <div class="py-3 flex justify-between">
          <dt class="text-slate-500">Monto a transferir</dt>
          <dd class="text-lg font-bold text-emerald-700">
            {{ formatMoney(amountCentsPreview, selectedOriginAccount.currency) }}
          </dd>
        </div>
      </dl>

      <div
        v-if="willRequireApproval"
        class="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800"
      >
        Esta transferencia quedará en revisión por un analista antes de debitar el saldo.
      </div>

      <div class="flex items-center justify-between pt-2">
        <button
          type="button"
          :disabled="submitting"
          class="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
          @click="step = 1"
        >
          Volver y editar
        </button>
        <button
          type="button"
          :disabled="submitting"
          class="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
          @click="confirmAndExecute"
        >
          {{ submitting ? 'Procesando operación...' : 'Confirmar transferencia' }}
        </button>
      </div>
    </div>

    <!-- PASO 3: Constancia / Voucher -->
    <div
      v-else-if="step === 3 && completedTransfer"
      class="bg-white rounded-xl border border-slate-200 p-6 space-y-5"
    >
      <div class="flex items-center justify-between">
        <div>
          <span
            class="inline-block px-2.5 py-1 rounded text-xs font-bold uppercase"
            :class="
              completedTransfer.status === 'completed'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-800'
            "
          >
            {{
              completedTransfer.status === 'completed'
                ? 'Transferencia Ejecutada'
                : 'Pendiente de Aprobación'
            }}
          </span>
          <h2 class="text-xl font-bold text-slate-900 mt-2">Constancia de Operación</h2>
        </div>
        <span class="text-xs font-mono text-slate-500">
          N° {{ completedTransfer.id.slice(0, 8).toUpperCase() }}
        </span>
      </div>

      <dl class="divide-y divide-slate-100 text-sm">
        <div class="py-2.5 flex justify-between">
          <dt class="text-slate-500">Fecha y hora</dt>
          <dd class="text-slate-900">{{ formatDateTime(completedTransfer.createdAt) }}</dd>
        </div>
        <div class="py-2.5 flex justify-between">
          <dt class="text-slate-500">Beneficiario</dt>
          <dd class="font-medium text-slate-900">{{ completedTransfer.toOwnerName }}</dd>
        </div>
        <div class="py-2.5 flex justify-between">
          <dt class="text-slate-500">Cuenta destino</dt>
          <dd class="font-mono text-slate-800">{{ completedTransfer.toAccountNumber }}</dd>
        </div>
        <div class="py-2.5 flex justify-between">
          <dt class="text-slate-500">Concepto</dt>
          <dd class="text-slate-900">{{ completedTransfer.concept }}</dd>
        </div>
        <div class="py-2.5 flex justify-between">
          <dt class="text-slate-500">Monto</dt>
          <dd class="text-lg font-bold text-slate-900">
            {{ formatMoney(completedTransfer.amountCents, completedTransfer.currency) }}
          </dd>
        </div>
      </dl>

      <div class="flex justify-end gap-3 pt-2">
        <RouterLink
          to="/dashboard"
          class="px-4 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50"
        >
          Ir al Resumen
        </RouterLink>
        <button
          type="button"
          class="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
          @click="startNewTransfer"
        >
          Nueva transferencia
        </button>
      </div>
    </div>

    <!-- Historial de transferencias enviadas -->
    <div v-if="userTransfers.length > 0" class="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-200">
        <h2 class="text-base font-bold text-slate-900">Mis transferencias recientes</h2>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse text-sm">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th class="py-3 px-6">Fecha</th>
              <th class="py-3 px-6">Destinatario</th>
              <th class="py-3 px-6">Concepto</th>
              <th class="py-3 px-6">Estado</th>
              <th class="py-3 px-6 text-right">Monto</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="tr in userTransfers" :key="tr.id">
              <td class="py-3 px-6 text-xs text-slate-500">{{ formatDateTime(tr.createdAt) }}</td>
              <td class="py-3 px-6 font-medium text-slate-800">{{ tr.toOwnerName }}</td>
              <td class="py-3 px-6 text-slate-600">
                {{ tr.concept }}
                <span v-if="tr.rejectionReason" class="block text-xs text-red-600">
                  Motivo: {{ tr.rejectionReason }}
                </span>
              </td>
              <td class="py-3 px-6">
                <span
                  class="px-2 py-0.5 rounded text-xs font-semibold"
                  :class="{
                    'bg-emerald-100 text-emerald-800': tr.status === 'completed',
                    'bg-amber-100 text-amber-800': tr.status === 'pending',
                    'bg-red-100 text-red-800': tr.status === 'rejected',
                  }"
                >
                  {{
                    tr.status === 'completed'
                      ? 'Completada'
                      : tr.status === 'pending'
                        ? 'Pendiente'
                        : 'Rechazada'
                  }}
                </span>
              </td>
              <td class="py-3 px-6 text-right font-semibold text-slate-900">
                {{ formatMoney(tr.amountCents, tr.currency) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>