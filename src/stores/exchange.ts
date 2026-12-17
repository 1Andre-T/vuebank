import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { fetchUsdToPenRate } from '@/services/exchangeApi'

const CACHE_KEY = 'vuebank_fx_cache'
const CACHE_TTL_MS = 15 * 60 * 1000 // 15 minutos

interface CachedExchange {
  penRate: number
  updatedAtUtc: string
  fetchedAt: number
}

export const useExchangeStore = defineStore('exchange', () => {
  const penRate = ref<number | null>(null)
  const updatedAtUtc = ref('')
  const fetchedAt = ref<number>(0)
  const loading = ref(false)
  const error = ref('')

  // Restaurar caché previo si existe
  const rawCache = localStorage.getItem(CACHE_KEY)
  if (rawCache) {
    try {
      const parsed = JSON.parse(rawCache) as CachedExchange
      penRate.value = parsed.penRate
      updatedAtUtc.value = parsed.updatedAtUtc
      fetchedAt.value = parsed.fetchedAt
    } catch {
      localStorage.removeItem(CACHE_KEY)
    }
  }

  const buyRate = computed(() => (penRate.value ? +(penRate.value - 0.015).toFixed(3) : null))
  const sellRate = computed(() => (penRate.value ? +(penRate.value + 0.015).toFixed(3) : null))

  async function loadRate(force = false) {
    const isFresh = penRate.value !== null && Date.now() - fetchedAt.value < CACHE_TTL_MS
    if (!force && isFresh) return

    loading.value = true
    error.value = ''
    try {
      const result = await fetchUsdToPenRate()
      penRate.value = result.penRate
      updatedAtUtc.value = result.updatedAtUtc
      fetchedAt.value = Date.now()

      const payload: CachedExchange = {
        penRate: result.penRate,
        updatedAtUtc: result.updatedAtUtc,
        fetchedAt: fetchedAt.value,
      }
      localStorage.setItem(CACHE_KEY, JSON.stringify(payload))
    } catch {
      error.value = 'No se pudo actualizar el tipo de cambio en este momento.'
    } finally {
      loading.value = false
    }
  }

  return {
    penRate,
    buyRate,
    sellRate,
    updatedAtUtc,
    loading,
    error,
    loadRate,
  }
})