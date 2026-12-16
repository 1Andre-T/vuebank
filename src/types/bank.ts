export type UserRole = 'client' | 'analyst' | 'admin'
export type Currency = 'PEN' | 'USD'

export interface BankUser {
  uid: string
  email: string
  displayName: string
  role: UserRole
}

export interface BankAccount {
  id: string
  ownerUid: string
  ownerEmail: string
  alias: string
  accountNumber: string
  cci: string
  currency: Currency
  balanceCents: number
  dailyLimitCents: number
  status: 'active' | 'blocked'
}

export interface AccountDirectoryEntry {
  accountNumber: string
  cci: string
  ownerName: string
  ownerEmail: string
  currency: Currency
  bankName: string
}

export interface BankTransaction {
  id: string
  accountId: string
  ownerUid: string
  type: 'debit' | 'credit'
  amountCents: number
  currency: Currency
  description: string
  reference: string
  createdAt: string
}

export interface BankTransfer {
  id: string
  fromAccountId: string
  fromAccountNumber: string
  fromOwnerUid: string
  fromOwnerEmail: string
  toAccountNumber: string
  toOwnerName: string
  amountCents: number
  currency: Currency
  concept: string
  status: 'completed' | 'pending' | 'rejected'
  reviewedBy?: string
  rejectionReason?: string
  createdAt: string
}