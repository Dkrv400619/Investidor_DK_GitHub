import { initializeApp, getApps, deleteApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

export interface FirebaseConfigInput {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  measurementId?: string;
}

const STORAGE_KEY = 'dk_firebase_config_v1';

const DEFAULT_FIREBASE_CONFIG: FirebaseConfigInput = {
  apiKey: 'AIzaSyAFlEQc3NYhZwAaKOoa-_Rk2VBqW85o9_w',
  authDomain: 'investidordk.firebaseapp.com',
  projectId: 'investidordk',
  storageBucket: 'investidordk.firebasestorage.app',
  messagingSenderId: '550167860465',
  appId: '1:550167860465:web:52a5babfb0f9ea6a468550',
  measurementId: 'G-2H0SY7Y73S',
};

export function getEnvFirebaseConfig(): FirebaseConfigInput | null {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
  const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;
  const appId = import.meta.env.VITE_FIREBASE_APP_ID as string | undefined;

  if (apiKey && authDomain && projectId && appId) {
    return {
      apiKey,
      authDomain,
      projectId,
      storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string) || '',
      messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string) || '',
      appId,
    };
  }
  return null;
}

export function getSavedFirebaseConfig(): FirebaseConfigInput | null {
  const envCfg = getEnvFirebaseConfig();
  if (envCfg) return envCfg;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FirebaseConfigInput;
      if (parsed.apiKey && parsed.authDomain && parsed.projectId && parsed.appId) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_FIREBASE_CONFIG;
}

export function saveFirebaseConfig(config: FirebaseConfigInput) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

export function clearSavedFirebaseConfig() {
  window.localStorage.removeItem(STORAGE_KEY);
}

let cachedServices: { app: FirebaseApp; auth: Auth; db: Firestore } | null = null;

export function getFirebaseServices(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (cachedServices) return cachedServices;
  const cfg = getSavedFirebaseConfig();
  if (!cfg) return null;

  const existing = getApps()[0];
  const app = existing ?? initializeApp(cfg);
  const auth = getAuth(app);
  let db: Firestore;
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    // Fallback if Firestore was already initialized or IndexedDB is blocked in private mode
    db = getFirestore(app);
  }
  cachedServices = { app, auth, db };
  return cachedServices;
}

export async function reinitializeFirebase(config: FirebaseConfigInput) {
  saveFirebaseConfig(config);
  const existing = getApps()[0];
  if (existing) {
    await deleteApp(existing);
  }
  cachedServices = null;
  return getFirebaseServices();
}
