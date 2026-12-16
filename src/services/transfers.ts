import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  where,
} from 'firebase/firestore'
import { db } from '@/services/firebase'
import type {
  AccountDirectoryEntry,
  BankAccount,
  BankTransaction,
  BankTransfer,
  Currency,
} from '@/types/bank'

export function requiresAnalystApproval(amountCents: number, currency: Currency): boolean {
  return currency === 'USD' ? amountCents > 150000 : amountCents > 500000
}

export async function getAccountDirectory(): Promise<AccountDirectoryEntry[]> {
  const snap = await getDocs(collection(db, 'accountDirectory'))
  return snap.docs.map((d) => d.data() as AccountDirectoryEntry)
}

export async function findDirectoryAccount(
  accountNumber: string,
): Promise<AccountDirectoryEntry | null> {
  const cleaned = accountNumber.trim()
  const directSnap = await getDoc(doc(db, 'accountDirectory', cleaned))
  if (directSnap.exists()) {
    return directSnap.data() as AccountDirectoryEntry
  }
  return null
}

export async function getUserTransfers(ownerUid: string): Promise<BankTransfer[]> {
  const snap = await getDocs(
    query(collection(db, 'transfers'), where('fromOwnerUid', '==', ownerUid)),
  )
  return snap.docs
    .map((d) => ({ ...(d.data() as Omit<BankTransfer, 'id'>), id: d.id }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export async function getPendingTransfers(): Promise<BankTransfer[]> {
  const snap = await getDocs(
    query(collection(db, 'transfers'), where('status', '==', 'pending'), orderBy('createdAt', 'desc')),
  ).catch(async () => {
    const fallback = await getDocs(
      query(collection(db, 'transfers'), where('status', '==', 'pending')),
    )
    return fallback
  })

  return snap.docs
    .map((d) => ({ ...(d.data() as Omit<BankTransfer, 'id'>), id: d.id }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export interface CreateTransferInput {
  fromAccountId: string
  toAccountNumber: string
  toOwnerName: string
  amountCents: number
  currency: Currency
  concept: string
}

export async function submitTransfer(input: CreateTransferInput): Promise<BankTransfer> {
  const createdAt = new Date().toISOString()
  const needsApproval = requiresAnalystApproval(input.amountCents, input.currency)

  // Localizamos previamente la cuenta destino en Firestore (si existe registrada)
  const destQuery = query(
    collection(db, 'accounts'),
    where('accountNumber', '==', input.toAccountNumber),
  )
  const destSnap = await getDocs(destQuery)
  const destDocRef = destSnap.empty ? null : doc(db, 'accounts', destSnap.docs[0]!.id)

  const fromDocRef = doc(db, 'accounts', input.fromAccountId)
  const transferRef = doc(collection(db, 'transfers'))

  return await runTransaction(db, async (transaction) => {
    const fromSnap = await transaction.get(fromDocRef)
    if (!fromSnap.exists()) {
      throw new Error('La cuenta de origen no existe.')
    }

    const fromAccount = fromSnap.data() as BankAccount

    if (fromAccount.status !== 'active') {
      throw new Error('La cuenta de origen se encuentra bloqueada.')
    }
    if (fromAccount.accountNumber === input.toAccountNumber) {
      throw new Error('No puedes transferir hacia la misma cuenta de origen.')
    }
    if (input.amountCents > fromAccount.balanceCents) {
      throw new Error('Saldo insuficiente para realizar esta operación.')
    }
    if (input.amountCents > fromAccount.dailyLimitCents) {
      throw new Error('El monto excede el límite diario permitido de tu cuenta.')
    }

    let destAccount: BankAccount | null = null
    if (destDocRef) {
      const destAccountSnap = await transaction.get(destDocRef)
      if (destAccountSnap.exists()) {
        destAccount = destAccountSnap.data() as BankAccount
        if (destAccount.currency !== fromAccount.currency) {
          throw new Error(
            `La cuenta destino está en ${destAccount.currency} y tu cuenta origen en ${fromAccount.currency}.`,
          )
        }
      }
    }

    const transferRecord: BankTransfer = {
      id: transferRef.id,
      fromAccountId: fromAccount.id,
      fromAccountNumber: fromAccount.accountNumber,
      fromOwnerUid: fromAccount.ownerUid,
      fromOwnerEmail: fromAccount.ownerEmail,
      toAccountNumber: input.toAccountNumber,
      toOwnerName: input.toOwnerName,
      amountCents: input.amountCents,
      currency: fromAccount.currency,
      concept: input.concept,
      status: needsApproval ? 'pending' : 'completed',
      createdAt,
    }

    transaction.set(transferRef, transferRecord)

    // Si no requiere aprobación, ejecutamos el cargo, el abono y los movimientos atómicamente
    if (!needsApproval) {
      transaction.update(fromDocRef, {
        balanceCents: fromAccount.balanceCents - input.amountCents,
      })

      const debitTxRef = doc(collection(db, 'transactions'))
      const debitTx: BankTransaction = {
        id: debitTxRef.id,
        accountId: fromAccount.id,
        ownerUid: fromAccount.ownerUid,
        type: 'debit',
        amountCents: input.amountCents,
        currency: fromAccount.currency,
        description: `Transferencia a ${input.toOwnerName} - ${input.concept}`,
        reference: `TRF-${transferRef.id.slice(0, 6).toUpperCase()}`,
        createdAt,
      }
      transaction.set(debitTxRef, debitTx)

      if (destDocRef && destAccount) {
        transaction.update(destDocRef, {
          balanceCents: destAccount.balanceCents + input.amountCents,
        })

        const creditTxRef = doc(collection(db, 'transactions'))
        const creditTx: BankTransaction = {
          id: creditTxRef.id,
          accountId: destAccount.id,
          ownerUid: destAccount.ownerUid,
          type: 'credit',
          amountCents: input.amountCents,
          currency: destAccount.currency,
          description: `Transferencia recibida de ${fromAccount.ownerEmail} - ${input.concept}`,
          reference: `TRF-${transferRef.id.slice(0, 6).toUpperCase()}`,
          createdAt,
        }
        transaction.set(creditTxRef, creditTx)
      }
    }

    return transferRecord
  })
}

export async function approvePendingTransfer(
  transfer: BankTransfer,
  analystEmail: string,
): Promise<void> {
  const destQuery = query(
    collection(db, 'accounts'),
    where('accountNumber', '==', transfer.toAccountNumber),
  )
  const destSnap = await getDocs(destQuery)
  const destDocRef = destSnap.empty ? null : doc(db, 'accounts', destSnap.docs[0]!.id)

  const fromDocRef = doc(db, 'accounts', transfer.fromAccountId)
  const transferRef = doc(db, 'transfers', transfer.id)
  const reviewedAt = new Date().toISOString()

  await runTransaction(db, async (transaction) => {
    const [freshTransferSnap, fromSnap] = await Promise.all([
      transaction.get(transferRef),
      transaction.get(fromDocRef),
    ])

    if (!freshTransferSnap.exists()) {
      throw new Error('La transferencia ya no existe.')
    }
    const freshTransfer = freshTransferSnap.data() as BankTransfer
    if (freshTransfer.status !== 'pending') {
      throw new Error('Esta transferencia ya fue procesada anteriormente.')
    }
    if (!fromSnap.exists()) {
      throw new Error('No se encontró la cuenta de origen.')
    }

    const fromAccount = fromSnap.data() as BankAccount
    if (transfer.amountCents > fromAccount.balanceCents) {
      throw new Error('El cliente ya no cuenta con saldo suficiente para aprobar esta operación.')
    }

    let destAccount: BankAccount | null = null
    if (destDocRef) {
      const destAccountSnap = await transaction.get(destDocRef)
      if (destAccountSnap.exists()) {
        destAccount = destAccountSnap.data() as BankAccount
      }
    }

    transaction.update(fromDocRef, {
      balanceCents: fromAccount.balanceCents - transfer.amountCents,
    })

    const debitTxRef = doc(collection(db, 'transactions'))
    transaction.set(debitTxRef, {
      id: debitTxRef.id,
      accountId: fromAccount.id,
      ownerUid: fromAccount.ownerUid,
      type: 'debit',
      amountCents: transfer.amountCents,
      currency: transfer.currency,
      description: `Transferencia aprobada a ${transfer.toOwnerName} - ${transfer.concept}`,
      reference: `TRF-${transfer.id.slice(0, 6).toUpperCase()}`,
      createdAt: reviewedAt,
    } satisfies BankTransaction)

    if (destDocRef && destAccount) {
      transaction.update(destDocRef, {
        balanceCents: destAccount.balanceCents + transfer.amountCents,
      })

      const creditTxRef = doc(collection(db, 'transactions'))
      transaction.set(creditTxRef, {
        id: creditTxRef.id,
        accountId: destAccount.id,
        ownerUid: destAccount.ownerUid,
        type: 'credit',
        amountCents: transfer.amountCents,
        currency: transfer.currency,
        description: `Transferencia recibida de ${transfer.fromOwnerEmail} - ${transfer.concept}`,
        reference: `TRF-${transfer.id.slice(0, 6).toUpperCase()}`,
        createdAt: reviewedAt,
      } satisfies BankTransaction)
    }

    transaction.update(transferRef, {
      status: 'completed',
      reviewedBy: analystEmail,
    })
  })
}

export async function rejectPendingTransfer(
  transferId: string,
  analystEmail: string,
  rejectionReason: string,
): Promise<void> {
  const transferRef = doc(db, 'transfers', transferId)
  await runTransaction(db, async (transaction) => {
    const snap = await transaction.get(transferRef)
    if (!snap.exists()) throw new Error('La transferencia no existe.')
    const data = snap.data() as BankTransfer
    if (data.status !== 'pending') {
      throw new Error('Esta transferencia ya fue procesada.')
    }
    transaction.update(transferRef, {
      status: 'rejected',
      reviewedBy: analystEmail,
      rejectionReason: rejectionReason.trim() || 'Rechazada por evaluación de riesgo',
    })
  })
}