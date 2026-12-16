import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  getIdTokenResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth'
import { auth } from '@/services/firebase'
import type { BankUser, UserRole } from '@/types/bank'

function resolveRole(email: string, claimRole?: unknown): UserRole {
  if (claimRole === 'analyst' || claimRole === 'admin' || claimRole === 'client') {
    return claimRole
  }
  if (email === 'analista@vuebank.pe') return 'analyst'
  if (email === 'admin@vuebank.pe') return 'admin'
  return 'client'
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<BankUser | null>(null)
  const initialized = ref(false)

  let resolveReady!: () => void
  const ready = new Promise<void>((resolve) => {
    resolveReady = resolve
  })

  async function syncFirebaseUser(fbUser: User | null) {
    if (!fbUser || !fbUser.email) {
      user.value = null
      return
    }
    const tokenResult = await getIdTokenResult(fbUser)
    const role = resolveRole(fbUser.email, tokenResult.claims.role)

    user.value = {
      uid: fbUser.uid,
      email: fbUser.email,
      displayName: fbUser.displayName ?? fbUser.email.split('@')[0] ?? 'Usuario',
      role,
    }
  }

  onAuthStateChanged(auth, async (fbUser) => {
    await syncFirebaseUser(fbUser)
    if (!initialized.value) {
      initialized.value = true
      resolveReady()
    }
  })

  const isAuthenticated = computed(() => user.value !== null)
  const isAnalyst = computed(() => user.value?.role === 'analyst')
  const isAdmin = computed(() => user.value?.role === 'admin')

  async function login(email: string, password: string) {
    const credential = await signInWithEmailAndPassword(auth, email, password)
    await syncFirebaseUser(credential.user)
  }

  async function logout() {
    await signOut(auth)
    user.value = null
  }

  return {
    user,
    initialized,
    ready,
    isAuthenticated,
    isAnalyst,
    isAdmin,
    login,
    logout,
  }
})