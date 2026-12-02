import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { getFirebaseServices } from './firebase';
import type {
  Asset,
  AssetClass,
  DividendEvent,
  FinancialGoal,
  Portfolio,
  Transaction,
} from '../types/investments';
import type {
  BankAccount,
  CategoryBudget,
  DebtItem,
  PersonalGoal,
  PersonalTransaction,
} from '../types/personalFinance';

export interface CloudVaultData {
  ownerId: string;
  updatedAt: string;
  clientId: string;
  portfolios: Portfolio[];
  assets: Asset[];
  dividends: DividendEvent[];
  transactions: Transaction[];
  goals: FinancialGoal[];
  consolidatedTargets: Record<AssetClass, number>;
  paidDarfMonths: string[];
  bankAccounts: BankAccount[];
  personalTxs: PersonalTransaction[];
  budgets: CategoryBudget[];
  debts: DebtItem[];
  personalGoals: PersonalGoal[];
}

// Firestore rejects `undefined` and non-finite numbers; also strips control characters from strings.
function stripUndefined<T>(value: T): T {
  if (typeof value === 'string') {
    return value.replace(/[\u0000-\u001F\u007F]/g, '') as unknown as T;
  }
  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : 0) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        clean[k] = stripUndefined(v);
      }
    }
    return clean as T;
  }
  return value;
}

export const CLIENT_INSTANCE_ID = `client-${Math.random().toString(36).slice(2, 10)}`;

export const cloudAuth = {
  subscribeAuth(callback: (user: User | null) => void): () => void {
    const services = getFirebaseServices();
    if (!services) {
      callback(null);
      return () => {};
    }
    return onAuthStateChanged(services.auth, callback);
  },

  async loginEmail(email: string, password: string) {
    const services = getFirebaseServices();
    if (!services) throw new Error('Firebase não configurado.');
    const cred = await signInWithEmailAndPassword(services.auth, email, password);
    return cred.user;
  },

  async registerEmail(email: string, password: string) {
    const services = getFirebaseServices();
    if (!services) throw new Error('Firebase não configurado.');
    const cred = await createUserWithEmailAndPassword(services.auth, email, password);
    return cred.user;
  },

  async loginGoogle() {
    const services = getFirebaseServices();
    if (!services) throw new Error('Firebase não configurado.');
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(services.auth, provider);
    return cred.user;
  },

  async logout() {
    const services = getFirebaseServices();
    if (!services) return;
    await signOut(services.auth);
  },
};

export const cloudVault = {
  subscribeVault(
    uid: string,
    onRemoteData: (data: CloudVaultData) => void,
    onError?: (err: Error) => void,
    onMissing?: () => void
  ): () => void {
    const services = getFirebaseServices();
    if (!services) return () => {};

    const ref = doc(services.db, 'users', uid, 'vault', 'main');
    return onSnapshot(
      ref,
      (snap) => {
        // Ignore local optimistic write echoes from this tab
        if (snap.metadata.hasPendingWrites) return;
        if (!snap.exists()) {
          // CRITICAL: Never treat an empty local IndexedDB cache on a new device as "missing on server"!
          // Only trigger onMissing when confirmed by the Firebase server (fromCache === false).
          if (snap.metadata.fromCache) return;
          onMissing?.();
          return;
        }
        const data = snap.data() as CloudVaultData;
        // Ignore echoes triggered by this exact browser tab
        if (data.clientId === CLIENT_INSTANCE_ID) return;
        onRemoteData(data);
      },
      (err) => {
        onError?.(err);
      }
    );
  },

  async saveVault(uid: string, payload: Omit<CloudVaultData, 'ownerId' | 'updatedAt' | 'clientId'>) {
    const services = getFirebaseServices();
    if (!services) throw new Error('Firebase não configurado.');

    const ref = doc(services.db, 'users', uid, 'vault', 'main');
    // Only send the exact fields allowed by firestore.rules (hasOnlyAllowedFields)
    const docData = stripUndefined<CloudVaultData>({
      portfolios: payload.portfolios,
      assets: payload.assets,
      dividends: payload.dividends,
      transactions: payload.transactions,
      goals: payload.goals,
      consolidatedTargets: payload.consolidatedTargets,
      paidDarfMonths: payload.paidDarfMonths,
      bankAccounts: payload.bankAccounts,
      personalTxs: payload.personalTxs,
      budgets: payload.budgets,
      debts: payload.debts,
      personalGoals: payload.personalGoals,
      ownerId: uid,
      updatedAt: new Date().toISOString(),
      clientId: CLIENT_INSTANCE_ID,
    });
    await setDoc(ref, docData, { merge: true });
    return docData.updatedAt;
  },
};
