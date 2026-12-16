import type { Currency } from '@/types/bank'

export function toCents(amount: number): number {
  return Math.round(amount * 100)
}

export function formatMoney(cents: number, currency: Currency): string {
  const amount = cents / 100
  const formatted = new Intl.NumberFormat('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)

  return currency === 'USD' ? `US$ ${formatted}` : `S/ ${formatted}`
}

export function maskAccountNumber(accountNumber: string): string {
  const digits = accountNumber.replace(/\D/g, '')
  const lastFour = digits.slice(-4) || accountNumber.slice(-4)
  return `****${lastFour}`
}

export function formatDateTime(isoDate: string): string {
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(isoDate))
}