import { ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { db } from '@/services/firebase'
import type { BankAccount, BankTransaction } from '@/types/bank'

const HIDE_BALANCES_KEY = 'vuebank_hide_balances'

export const useBankStore = defineStore('bank', () => {
  const accounts = ref<BankAccount[]>([])
  const transactions = ref<BankTransaction[]>([])
  const loading = ref(false)
  const error = ref('')

  const hideBalances = ref(localStorage.getItem(HIDE_BALANCES_KEY) === 'true')

  watch(hideBalances, (val) => {
    localStorage.setItem(HIDE_BALANCES_KEY, String(val))
  })

  function toggleBalances() {
    hideBalances.value = !hideBalances.value
  }

  async function loadDashboardData(ownerUid: string) {
    loading.value = true
    error.value = ''
    try {
      const [accountsSnap, transactionsSnap] = await Promise.all([
        getDocs(query(collection(db, 'accounts'), where('ownerUid', '==', ownerUid))),
        getDocs(query(collection(db, 'transactions'), where('ownerUid', '==', ownerUid))),
      ])

      accounts.value = accountsSnap.docs.map((d) => ({
        ...(d.data() as Omit<BankAccount, 'id'>),
        id: d.id,
      }))

      transactions.value = transactionsSnap.docs
        .map((d) => ({
          ...(d.data() as Omit<BankTransaction, 'id'>),
          id: d.id,
        }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    } catch {
      error.value = 'No se pudieron cargar las cuentas y movimientos desde Firestore.'
    } finally {
      loading.value = false
    }
  }

  return {
    accounts,
    transactions,
    loading,
    error,
    hideBalances,
    toggleBalances,
    loadDashboardData,
  }
})