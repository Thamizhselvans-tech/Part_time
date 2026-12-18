const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyDazIs98OKd2KJG6MdsSvUIxnY0qEDCFmg',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'partime-3d639.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'partime-3d639',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'partime-3d639.firebasestorage.app',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '687277268437',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:687277268437:web:75c7b7a69769b69c2ab15c',
};

let cachedAuth: import('firebase/auth').Auth | null = null;
let emulatorConnected = false;

export function getFirebaseAuth(): import('firebase/auth').Auth | null {
  try {
    if (!cachedAuth) {
      // Lazy-require to avoid top-level module evaluation crashes on Hermes
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { getApp, getApps, initializeApp } = require('firebase/app') as typeof import('firebase/app');
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { connectAuthEmulator, getAuth } = require('firebase/auth') as typeof import('firebase/auth');
      const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
      cachedAuth = getAuth(app);
      const emulatorUrl = process.env.EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_URL;
      if (emulatorUrl && !emulatorConnected) {
        emulatorConnected = true;
        connectAuthEmulator(cachedAuth, emulatorUrl, { disableWarnings: true });
      }
    }
    return cachedAuth;
  } catch {
    return null;
  }
}

export function subscribeFirebaseAuthState(cb: () => void): () => void {
  try {
    const auth = getFirebaseAuth();
    if (!auth) {
      cb();
      return () => {};
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { onAuthStateChanged } = require('firebase/auth') as typeof import('firebase/auth');
    return onAuthStateChanged(auth, () => cb());
  } catch {
    cb();
    return () => {};
  }
}

export async function signOutFirebaseAuth(): Promise<void> {
  try {
    const auth = getFirebaseAuth();
    if (!auth?.currentUser) return;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { signOut } = require('firebase/auth') as typeof import('firebase/auth');
    await signOut(auth);
  } catch {
    // ignore
  }
}
