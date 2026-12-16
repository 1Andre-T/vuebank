import { collection, doc, getDocs, query, where, writeBatch } from 'firebase/firestore'
import { db } from '@/services/firebase'
import type { AccountDirectoryEntry, BankAccount, BankTransaction, BankUser } from '@/types/bank'

const DIRECTORY_ENTRIES: AccountDirectoryEntry[] = [
  {
    accountNumber: '191-98451230-0-21',
    cci: '00219100984512300215',
    ownerName: 'Cliente Uno VueBank',
    ownerEmail: 'cliente1@vuebank.pe',
    currency: 'PEN',
    bankName: 'VueBank Perú',
  },
  {
    accountNumber: '191-98451231-1-84',
    cci: '00219100984512311842',
    ownerName: 'Cliente Uno VueBank',
    ownerEmail: 'cliente1@vuebank.pe',
    currency: 'USD',
    bankName: 'VueBank Perú',
  },
  {
    accountNumber: '191-77340912-0-45',
    cci: '00219100773409120459',
    ownerName: 'Cliente Dos VueBank',
    ownerEmail: 'cliente2@vuebank.pe',
    currency: 'PEN',
    bankName: 'VueBank Perú',
  },
  {
    accountNumber: '191-77340913-1-19',
    cci: '00219100773409131190',
    ownerName: 'Cliente Dos VueBank',
    ownerEmail: 'cliente2@vuebank.pe',
    currency: 'USD',
    bankName: 'VueBank Perú',
  },
]

function daysAgoIso(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date.toISOString()
}

export async function seedUserBankingData(user: BankUser): Promise<boolean> {
  const accountsRef = collection(db, 'accounts')
  const existingSnap = await getDocs(query(accountsRef, where('ownerUid', '==', user.uid)))

  if (!existingSnap.empty) {
    return false
  }

  const batch = writeBatch(db)

  for (const entry of DIRECTORY_ENTRIES) {
    const dirRef = doc(db, 'accountDirectory', entry.accountNumber)
    batch.set(dirRef, entry)
  }

  const isClientTwo = user.email === 'cliente2@vuebank.pe'

  const penAccountId = `${user.uid}_pen`
  const usdAccountId = `${user.uid}_usd`

  const accounts: BankAccount[] = isClientTwo
    ? [
        {
          id: penAccountId,
          ownerUid: user.uid,
          ownerEmail: user.email,
          alias: 'Cuenta Corriente Soles',
          accountNumber: '191-77340912-0-45',
          cci: '00219100773409120459',
          currency: 'PEN',
          balanceCents: 892050, // S/ 8,920.50
          dailyLimitCents: 1000000, // S/ 10,000.00
          status: 'active',
        },
        {
          id: usdAccountId,
          ownerUid: user.uid,
          ownerEmail: user.email,
          alias: 'Cuenta Ahorros Dólares',
          accountNumber: '191-77340913-1-19',
          cci: '00219100773409131190',
          currency: 'USD',
          balanceCents: 185000, // US$ 1,850.00
          dailyLimitCents: 300000, // US$ 3,000.00
          status: 'active',
        },
      ]
    : [
        {
          id: penAccountId,
          ownerUid: user.uid,
          ownerEmail: user.email,
          alias: 'Cuenta Sueldo Soles',
          accountNumber: '191-98451230-0-21',
          cci: '00219100984512300215',
          currency: 'PEN',
          balanceCents: 1245080, // S/ 12,450.80
          dailyLimitCents: 1500000, // S/ 15,000.00
          status: 'active',
        },
        {
          id: usdAccountId,
          ownerUid: user.uid,
          ownerEmail: user.email,
          alias: 'Cuenta Ahorro Dólares',
          accountNumber: '191-98451231-1-84',
          cci: '00219100984512311842',
          currency: 'USD',
          balanceCents: 325000, // US$ 3,250.00
          dailyLimitCents: 500000, // US$ 5,000.00
          status: 'active',
        },
      ]

  for (const acc of accounts) {
    batch.set(doc(db, 'accounts', acc.id), acc)
  }

  const sampleMovements: Array<{
    isUsd: boolean
    type: 'debit' | 'credit'
    amountCents: number
    description: string
    daysAgo: number
  }> = [
    { isUsd: false, type: 'credit', amountCents: 450000, description: 'Abono de haberes mensual', daysAgo: 1 },
    { isUsd: false, type: 'debit', amountCents: 18540, description: 'Supermercados Wong - Consumo POS', daysAgo: 2 },
    { isUsd: true, type: 'credit', amountCents: 50000, description: 'Transferencia recibida exterior', daysAgo: 3 },
    { isUsd: false, type: 'debit', amountCents: 12990, description: 'Pago servicio Luz del Sur', daysAgo: 4 },
    { isUsd: false, type: 'debit', amountCents: 6500, description: 'Recarga transporte Metropolitano', daysAgo: 5 },
    { isUsd: true, type: 'debit', amountCents: 4999, description: 'Suscripción software nube', daysAgo: 6 },
    { isUsd: false, type: 'credit', amountCents: 25000, description: 'Transferencia recibida - Reembolso', daysAgo: 8 },
    { isUsd: false, type: 'debit', amountCents: 8900, description: 'Pago internet fibra óptica', daysAgo: 10 },
    { isUsd: false, type: 'debit', amountCents: 21050, description: 'Restaurante La Mar - Consumo', daysAgo: 12 },
    { isUsd: true, type: 'credit', amountCents: 30000, description: 'Depósito ahorro mensual USD', daysAgo: 14 },
    { isUsd: false, type: 'debit', amountCents: 5400, description: 'Farmacias Inkafarma', daysAgo: 15 },
    { isUsd: false, type: 'debit', amountCents: 14500, description: 'Grifo Primax - Combustible', daysAgo: 17 },
    { isUsd: false, type: 'credit', amountCents: 12000, description: 'Devolución compra comercio', daysAgo: 19 },
    { isUsd: true, type: 'debit', amountCents: 8500, description: 'Compra tienda online internacional', daysAgo: 21 },
    { isUsd: false, type: 'debit', amountCents: 7850, description: 'Pago agua Sedapal', daysAgo: 23 },
    { isUsd: false, type: 'debit', amountCents: 32000, description: 'Transferencia enviada alquiler', daysAgo: 25 },
    { isUsd: false, type: 'credit', amountCents: 450000, description: 'Abono de haberes mensual', daysAgo: 31 },
    { isUsd: false, type: 'debit', amountCents: 19800, description: 'Plaza Vea - Compras del mes', daysAgo: 33 },
    { isUsd: true, type: 'credit', amountCents: 40000, description: 'Compra de dólares tipo cambio', daysAgo: 35 },
    { isUsd: false, type: 'debit', amountCents: 11200, description: 'Pago telefonía móvil', daysAgo: 38 },
    { isUsd: false, type: 'debit', amountCents: 9500, description: 'Cineplanet - Entradas y confitería', daysAgo: 41 },
    { isUsd: true, type: 'debit', amountCents: 12000, description: 'Reserva alojamiento viaje', daysAgo: 44 },
    { isUsd: false, type: 'credit', amountCents: 18000, description: 'Transferencia recibida Yape/Plin', daysAgo: 47 },
    { isUsd: false, type: 'debit', amountCents: 15600, description: 'Tienda por departamento Saga', daysAgo: 50 },
    { isUsd: false, type: 'debit', amountCents: 6200, description: 'Cafetería Starbucks', daysAgo: 54 },
    { isUsd: false, type: 'credit', amountCents: 450000, description: 'Abono de haberes mensual', daysAgo: 61 },
    { isUsd: true, type: 'credit', amountCents: 25000, description: 'Depósito ahorro USD', daysAgo: 65 },
    { isUsd: false, type: 'debit', amountCents: 24000, description: 'Mantenimiento vehicular', daysAgo: 70 },
    { isUsd: false, type: 'debit', amountCents: 13400, description: 'Pago servicio electricidad', daysAgo: 76 },
    { isUsd: false, type: 'credit', amountCents: 15000, description: 'Bono productividad', daysAgo: 82 },
  ]

  sampleMovements.forEach((item, index) => {
    const txId = `${user.uid}_tx_${String(index + 1).padStart(2, '0')}`
    const tx: BankTransaction = {
      id: txId,
      accountId: item.isUsd ? usdAccountId : penAccountId,
      ownerUid: user.uid,
      type: item.type,
      amountCents: item.amountCents,
      currency: item.isUsd ? 'USD' : 'PEN',
      description: item.description,
      reference: `OP-${2026000 + index + 1}`,
      createdAt: daysAgoIso(item.daysAgo),
    }
    batch.set(doc(db, 'transactions', txId), tx)
  })

  await batch.commit()
  return true
}